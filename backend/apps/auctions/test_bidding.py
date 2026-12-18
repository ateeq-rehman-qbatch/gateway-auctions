import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal

import pytest
from asgiref.sync import async_to_sync, sync_to_async
from channels.testing import WebsocketCommunicator
from django.contrib import admin
from django.db import connection
from django.utils import timezone
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Role
from apps.auctions import services
from apps.auctions.consumers import AuctionConsumer
from apps.auctions.models import Auction, Bid, Outcome, Status

from .tests import api, make_auction, make_lot, tmp_media, user  # noqa: F401

pytestmark = pytest.mark.django_db


@pytest.fixture
def seller():
    return user("s@example.com")


@pytest.fixture
def buyer():
    return user("b@example.com", Role.BUYER)


@pytest.fixture
def buyer2():
    u = user("b2@example.com", Role.BUYER)
    u.full_name = "Carl Jones"
    u.save()
    return u


@pytest.fixture
def auction(seller):
    return make_auction(make_lot(seller))  # live, starts 100, +5, ends in 1h


def post_bid(u, auction, amount):
    return api(u).post(f"/api/auctions/{auction.pk}/bids/", {"amount": str(amount)}, format="json")


# ---------- happy path and the rules ----------
def test_bid_flow_and_minimums(auction, buyer, buyer2):
    res = post_bid(buyer, auction, "100.00")
    assert res.status_code == 201
    assert res.data["auction"]["current_price"] == "100.00" and res.data["auction"]["min_next_bid"] == "105.00"
    assert res.data["auction"]["you_are_highest"] is True and res.data["bid"]["bidder"] == "Bea Buyer"  # your own bid is un-masked
    low = post_bid(buyer2, auction, "104.99")
    assert low.status_code == 400 and low.data["code"] == "bid_too_low"
    assert post_bid(buyer2, auction, "105.00").status_code == 201
    auction.refresh_from_db()
    assert (auction.current_price, auction.bid_count, auction.current_bidder_id) == (Decimal("105.00"), 2, buyer2.id)


def test_first_bid_below_starting_price_rejected(auction, buyer):
    res = post_bid(buyer, auction, "99.99")
    assert res.status_code == 400 and res.data["code"] == "bid_too_low"
    assert Bid.objects.count() == 0


def test_already_highest(auction, buyer):
    post_bid(buyer, auction, "100")
    res = post_bid(buyer, auction, "200")
    assert res.status_code == 400 and res.data["code"] == "already_highest"
    assert "already the highest bidder" in res.data["detail"]


@pytest.mark.parametrize("status", [Status.SCHEDULED, Status.ENDED])
def test_not_live(seller, buyer, status):
    a = make_auction(make_lot(seller), status=status)
    res = post_bid(buyer, a, "100")
    assert res.status_code == 400 and res.data["code"] == "auction_not_live"


@pytest.mark.parametrize("status", [Status.DRAFT, Status.CANCELLED])
def test_not_live_service_level(seller, buyer, status):
    a = make_auction(make_lot(seller), status=status)
    with pytest.raises(services.BidError) as exc:
        services.place_bid(a.pk, buyer, Decimal("100"))
    assert exc.value.code == "auction_not_live"


def test_past_end_time_even_if_status_still_live(seller, buyer):
    a = make_auction(make_lot(seller), end_time=timezone.now() - timedelta(seconds=1))
    res = post_bid(buyer, a, "100")
    assert res.status_code == 400 and res.data["code"] == "auction_ended"


def test_seller_and_non_buyers_rejected(auction, seller):
    assert post_bid(seller, auction, "100").data["code"] == "seller_cannot_bid"
    other_seller = user("o@example.com")
    res = post_bid(other_seller, auction, "100")
    assert res.status_code == 403 and res.data["code"] == "buyers_only"
    assert api().post(f"/api/auctions/{auction.pk}/bids/", {"amount": "100"}, format="json").status_code == 401
    assert Bid.objects.count() == 0


def test_bad_amounts(auction, buyer):
    assert post_bid(buyer, auction, "100.123").status_code == 400
    assert post_bid(buyer, auction, "-5").status_code == 400
    assert post_bid(buyer, auction, "abc").status_code == 400


def test_unknown_or_hidden_auction(buyer, seller):
    assert post_bid(buyer, type("A", (), {"pk": 99999}), "100").status_code == 404
    draft = make_auction(make_lot(seller), status=Status.DRAFT)
    assert api(buyer).get(f"/api/auctions/{draft.pk}/bids/").status_code == 404


# ---------- anti-sniping ----------
def test_bid_in_last_two_minutes_extends(seller, buyer, scheduled):
    end = timezone.now() + timedelta(seconds=90)
    a = make_auction(make_lot(seller), end_time=end)
    res = post_bid(buyer, a, "100")
    assert res.status_code == 201
    a.refresh_from_db()
    assert a.end_time == end + timedelta(minutes=2) and a.extended_count == 1
    assert scheduled["close"] == [a.pk]  # close re-scheduled for the new end time


def test_early_bid_does_not_extend(auction, buyer, scheduled):
    end = auction.end_time
    post_bid(buyer, auction, "100")
    auction.refresh_from_db()
    assert auction.end_time == end and auction.extended_count == 0 and scheduled["close"] == []


# ---------- history and my bids ----------
def test_bid_history_paginated_and_masked(auction, buyer, buyer2):
    post_bid(buyer, auction, "100")
    post_bid(buyer2, auction, "105")
    res = api().get(f"/api/auctions/{auction.pk}/bids/")
    assert res.status_code == 200 and res.data["count"] == 2
    assert [b["amount"] for b in res.data["results"]] == ["105.00", "100.00"]
    assert res.data["results"][0]["bidder"] == "C*** J."
    assert "bidder_id" not in res.data["results"][0]
    detail = api().get(f"/api/auctions/{auction.pk}/").data
    assert detail["bids"][0]["bidder"] == "C*** J." and detail["bid_count"] == 2


def test_my_bids_states(seller, buyer, buyer2):
    live = make_auction(make_lot(seller, title="L"))
    won = make_auction(make_lot(seller, title="W"))
    lost = make_auction(make_lot(seller, title="X"))
    post_bid(buyer, live, "100"); post_bid(buyer2, live, "105")   # buyer outbid, buyer2 winning
    post_bid(buyer, won, "100")                                    # buyer wins
    post_bid(buyer, lost, "100"); post_bid(buyer2, lost, "105")   # buyer2 wins
    past = timezone.now() - timedelta(seconds=1)
    Auction.objects.filter(pk__in=[won.pk, lost.pk]).update(end_time=past)
    services.close_auction(won.pk); services.close_auction(lost.pk)

    def states(u):
        res = api(u).get("/api/me/bids/")
        return {r["lot"]["title"]: (r["state"], r["my_highest_bid"], r["my_bid_count"]) for r in res.data["results"]}

    assert states(buyer) == {"L": ("outbid", "100.00", 1), "W": ("won", "100.00", 1), "X": ("lost", "100.00", 1)}
    assert states(buyer2) == {"L": ("winning", "105.00", 1), "X": ("won", "105.00", 1)}
    assert api().get("/api/me/bids/").status_code == 401


# ---------- immutability ----------
def test_bids_are_immutable(auction, buyer):
    post_bid(buyer, auction, "100")
    bid = Bid.objects.get()
    c = api(buyer)
    for method in ("put", "patch", "delete"):
        assert getattr(c, method)(f"/api/auctions/{auction.pk}/bids/{bid.pk}/").status_code == 404
        assert getattr(c, method)(f"/api/auctions/{auction.pk}/bids/").status_code in (403, 405)
    ma = admin.site._registry[Bid]
    assert not ma.has_add_permission(None) and not ma.has_change_permission(None) and not ma.has_delete_permission(None)


# ---------- concurrency ----------
@pytest.mark.django_db(transaction=True)
def test_simultaneous_identical_bids_only_one_wins(seller):
    a = make_auction(make_lot(seller))
    buyers = [user(f"c{i}@example.com", Role.BUYER) for i in range(2)]
    barrier = threading.Barrier(2)

    def attempt(u):
        try:
            barrier.wait()
            services.place_bid(a.pk, u, Decimal("100.00"))
            return "ok"
        except services.BidError as exc:
            return exc.code
        finally:
            connection.close()

    with ThreadPoolExecutor(2) as pool:
        results = sorted(pool.map(attempt, buyers))
    assert results == ["bid_too_low", "ok"]
    a.refresh_from_db()
    assert a.bid_count == 1 and Bid.objects.filter(auction=a).count() == 1 and a.current_price == Decimal("100.00")


@pytest.mark.django_db(transaction=True)
def test_many_simultaneous_bids_stay_consistent(seller):
    a = make_auction(make_lot(seller))
    buyers = [user(f"m{i}@example.com", Role.BUYER) for i in range(6)]
    barrier = threading.Barrier(6)

    def attempt(args):
        i, u = args
        try:
            barrier.wait()
            services.place_bid(a.pk, u, Decimal("100") + 5 * i)
            return True
        except services.BidError:
            return False
        finally:
            connection.close()

    with ThreadPoolExecutor(6) as pool:
        ok = sum(pool.map(attempt, enumerate(buyers)))
    a.refresh_from_db()
    amounts = list(Bid.objects.filter(auction=a).order_by("id").values_list("amount", flat=True))
    assert a.bid_count == ok == len(amounts) >= 1
    assert amounts == sorted(amounts) and len(set(amounts)) == len(amounts)  # strictly rising
    assert a.current_price == amounts[-1]


# ---------- websocket ----------
def comm_for(a, token=None):
    path = f"/ws/auctions/{a.pk}/" + (f"?token={token}" if token else "")
    c = WebsocketCommunicator(AuctionConsumer.as_asgi(), path)
    c.scope["url_route"] = {"kwargs": {"auction_id": a.pk}}
    return c


@pytest.mark.django_db(transaction=True)
def test_ws_snapshot_then_bid_event(seller, buyer, buyer2):
    a = make_auction(make_lot(seller))
    services.place_bid(a.pk, buyer, Decimal("100"))
    tok_buyer = str(AccessToken.for_user(buyer))

    async def scenario():
        anon, mine = comm_for(a), comm_for(a, tok_buyer)
        assert (await anon.connect())[0] and (await mine.connect())[0]
        s_anon, s_mine = await anon.receive_json_from(), await mine.receive_json_from()
        assert s_anon["type"] == "snapshot" and s_anon["current_price"] == "100.00"
        assert s_anon["min_next_bid"] == "105.00" and s_anon["bid_count"] == 1 and s_anon["status"] == "live"
        assert s_anon["bids"][0]["bidder"] == "B*** B." and s_anon["server_time"] and "reserve_met" in s_anon
        assert s_anon["you_are_highest"] is False and s_mine["you_are_highest"] is True
        await sync_to_async(services.place_bid)(a.pk, buyer2, Decimal("105"))
        e_anon, e_mine = await anon.receive_json_from(timeout=3), await mine.receive_json_from(timeout=3)
        for e in (e_anon, e_mine):
            assert e["type"] == "bid_placed" and e["amount"] == "105.00" and e["bidder"] == "C*** J."
            assert e["bid_count"] == 2 and e["current_price"] == "105.00" and e["min_next_bid"] == "110.00"
            assert e["extended"] is False and e["end_time"] and "_bidder_id" not in e
        assert e_anon["you_are_highest"] is False and e_mine["you_are_highest"] is False
        await anon.disconnect(); await mine.disconnect()

    async_to_sync(scenario)()


@pytest.mark.django_db(transaction=True)
def test_ws_extension_and_end_events(seller, buyer):
    a = make_auction(make_lot(seller), end_time=timezone.now() + timedelta(seconds=60))

    async def scenario():
        c = comm_for(a)
        await c.connect()
        await c.receive_json_from()
        await sync_to_async(services.place_bid)(a.pk, buyer, Decimal("100"))
        e = await c.receive_json_from(timeout=3)
        assert e["extended"] is True and e["extended_count"] == 1
        await sync_to_async(Auction.objects.filter(pk=a.pk).update)(end_time=timezone.now() - timedelta(seconds=1))
        await sync_to_async(services.close_auction)(a.pk)
        ended = await c.receive_json_from(timeout=3)
        assert ended["type"] == "auction_ended" and ended["outcome"] == Outcome.SOLD
        assert ended["final_price"] == "100.00" and ended["winner"] == "B*** B."
        await c.disconnect()

    async_to_sync(scenario)()


@pytest.mark.django_db(transaction=True)
def test_ws_start_event_bad_token_and_hidden_auction(seller):
    sched = make_auction(make_lot(seller), status=Status.SCHEDULED, start_time=timezone.now() - timedelta(seconds=1))
    draft = make_auction(make_lot(seller, title="D"), status=Status.DRAFT)

    async def scenario():
        c = comm_for(sched, token="garbage")  # bad token = anonymous, not rejected
        assert (await c.connect())[0]
        snap = await c.receive_json_from()
        assert snap["status"] == "scheduled" and snap["you_are_highest"] is False
        await sync_to_async(services.start_auction)(sched.pk)
        assert (await c.receive_json_from(timeout=3))["type"] == "auction_started"
        await c.send_json_to({"type": "bid", "amount": "999"})  # read-only: ignored
        assert await c.receive_nothing(timeout=0.3)
        await c.disconnect()
        hidden = comm_for(draft)
        connected, code = await hidden.connect()
        assert connected is False and code == 4404

    async_to_sync(scenario)()


# ---------- seller dashboard summary ----------
def test_seller_summary_counts_and_rows(seller, buyer):
    from apps.lots.models import Lot  # noqa: F401

    make_lot(seller, title="No auction")                                   # draft (no auction)
    make_auction(make_lot(seller, title="D"), status=Status.DRAFT)         # draft
    make_auction(make_lot(seller, title="S"), status=Status.SCHEDULED)
    live = make_auction(make_lot(seller, title="L"))
    live.current_price, live.bid_count = Decimal("120"), 2
    live.save()
    sold = make_auction(make_lot(seller, title="Sold"), status=Status.ENDED, outcome=Outcome.SOLD)
    make_auction(make_lot(seller, title="Unsold"), status=Status.ENDED, outcome=Outcome.UNSOLD)
    make_auction(make_lot(user("other@example.com"), title="Not mine"))   # other seller's lot

    res = api(seller).get("/api/sellers/me/summary/")
    assert res.status_code == 200
    assert res.data["counts"] == {"draft": 2, "scheduled": 1, "live": 1, "sold": 1}
    rows = {r["title"]: r for r in res.data["lots"]}
    assert set(rows) == {"No auction", "D", "S", "L", "Sold", "Unsold"}
    assert rows["L"]["current_price"] == "120.00" and rows["L"]["bid_count"] == 2 and rows["L"]["time_remaining"] > 0
    assert rows["No auction"]["status"] is None and rows["Sold"]["auction_id"] == sold.pk
    assert rows["L"]["cover_thumb"]


def test_seller_summary_is_seller_only(buyer):
    assert api(buyer).get("/api/sellers/me/summary/").status_code == 403
    assert api().get("/api/sellers/me/summary/").status_code == 401


# ---------- celery tasks (called directly; the broker is not involved) ----------
def test_celery_tasks_delegate_to_services(seller, buyer, scheduled):
    from datetime import timedelta

    from apps.auctions import tasks

    now = timezone.now()
    due = make_auction(make_lot(seller), status=Status.SCHEDULED, start_time=now - timedelta(minutes=1), end_time=now + timedelta(hours=1))
    assert tasks.start_auction(due.pk) is True
    over = make_auction(make_lot(seller, title="Over"), start_time=now - timedelta(hours=2), end_time=now - timedelta(minutes=1))
    assert tasks.close_auction(over.pk) == "closed"
    stuck = make_auction(make_lot(seller, title="Stuck"), start_time=now - timedelta(hours=2), end_time=now - timedelta(minutes=2))
    assert tasks.sweep_auctions() == {"started": 0, "closed": 1}
    stuck.refresh_from_db()
    assert stuck.status == Status.ENDED
