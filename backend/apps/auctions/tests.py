import io
from datetime import timedelta
from decimal import Decimal

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.auctions import services
from apps.auctions.models import Auction, Outcome, Status
from apps.lots.models import Lot, LotImage

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def tmp_media(settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)


def user(email, role=Role.SELLER):
    return User.objects.create_user(
        email=email, password="x", full_name="Sam Seller" if role == Role.SELLER else "Bea Buyer",
        role=role, company_name="Acme" if role == Role.SELLER else "",
    )


def api(u=None):
    c = APIClient()
    if u:
        c.force_authenticate(u)
    return c


def make_lot(seller, n_images=2, title="Turbo"):
    lot = Lot.objects.create(seller=seller, lot_number=Lot.objects.filter(seller=seller).count() + 1,
                             title=title, description="d")
    for i in range(n_images):
        buf = io.BytesIO()
        Image.new("RGB", (900, 700), "red").save(buf, "JPEG")
        LotImage.objects.create(lot=lot, image=SimpleUploadedFile(f"{i}.jpg", buf.getvalue(), "image/jpeg"), position=i)
    return lot


@pytest.fixture
def seller():
    return user("s@example.com")


@pytest.fixture
def lot(seller):
    return make_lot(seller)


def payload(**over):
    now = timezone.now()
    data = {"starting_price": "100.00", "end_time": (now + timedelta(days=1)).isoformat()}
    data.update(over)
    return data


def create(c, lot, **over):
    return c.post(f"/api/auctions/lots/{lot.id}/auction/", payload(**over), format="json")


def make_auction(lot, status=Status.LIVE, **over):
    now = timezone.now()
    d = dict(lot=lot, starting_price=Decimal("100"), bid_increment=Decimal("5"),
             start_time=now - timedelta(hours=1), end_time=now + timedelta(hours=1), status=status)
    d.update(over)
    return Auction.objects.create(**d)


# ---------- validation ----------
@pytest.mark.parametrize("over,field", [
    ({"starting_price": "0"}, "starting_price"),
    ({"starting_price": "-5"}, "starting_price"),
    ({"bid_increment": "0"}, "bid_increment"),
    ({"reserve_price": "50.00"}, "reserve_price"),
    ({"end_time": (timezone.now() - timedelta(hours=1)).isoformat()}, "end_time"),
    ({"end_time": (timezone.now() + timedelta(minutes=5)).isoformat()}, "end_time"),
    ({"start_time": (timezone.now() - timedelta(days=1)).isoformat()}, "start_time"),
])
def test_validation_errors(seller, lot, over, field):
    res = create(api(seller), lot, **over)
    assert res.status_code == 400 and field in res.data


def test_end_must_follow_start(seller, lot):
    s = timezone.now() + timedelta(days=2)
    res = create(api(seller), lot, start_time=s.isoformat(), end_time=(s - timedelta(hours=1)).isoformat())
    assert res.status_code == 400 and "end_time" in res.data


def test_defaults_and_reserve_equal_to_start_ok(seller, lot):
    res = create(api(seller), lot, reserve_price="100.00")
    assert res.status_code == 201
    assert res.data["bid_increment"] == "5.00" and res.data["status"] == "draft"
    assert res.data["reserve_price"] == "100.00"  # owner sees it


def test_create_permissions(seller, lot):
    buyer = user("b@example.com", Role.BUYER)
    other = user("o@example.com")
    assert create(api(buyer), lot).status_code == 403
    assert create(api(other), lot).status_code == 403
    assert create(api(), lot).status_code == 401


def test_one_auction_per_lot(seller, lot):
    c = api(seller)
    assert create(c, lot).status_code == 201
    assert create(c, lot).status_code == 400


# ---------- publish ----------
def test_create_and_publish_now_goes_live(seller, lot, scheduled):
    res = create(api(seller), lot, publish=True)
    assert res.status_code == 201 and res.data["status"] == "live"
    assert scheduled["close"] == [res.data["id"]] and scheduled["start"] == []


def test_publish_future_start_is_scheduled(seller, lot, scheduled):
    start = timezone.now() + timedelta(days=1)
    res = create(api(seller), lot, publish=True, start_time=start.isoformat(),
                 end_time=(start + timedelta(days=2)).isoformat())
    assert res.data["status"] == "scheduled"
    assert scheduled["start"] == [res.data["id"]] and scheduled["close"] == [res.data["id"]]


def test_publish_needs_two_images(seller, scheduled):
    lot = make_lot(seller, n_images=2)
    c = api(seller)
    aid = create(c, lot).data["id"]
    lot.images.first().delete()
    res = c.post(f"/api/auctions/{aid}/publish/")
    assert res.status_code == 400 and "photos" in res.data["detail"]
    assert Auction.objects.get(pk=aid).status == Status.DRAFT


def test_publish_twice_rejected_and_owner_only(seller, lot):
    c = api(seller)
    aid = create(c, lot).data["id"]
    assert api(user("o@example.com")).post(f"/api/auctions/{aid}/publish/").status_code == 404
    assert c.post(f"/api/auctions/{aid}/publish/").status_code == 200
    assert c.post(f"/api/auctions/{aid}/publish/").status_code == 400


def test_patch_only_while_draft(seller, lot):
    c = api(seller)
    aid = create(c, lot).data["id"]
    assert c.patch(f"/api/auctions/{aid}/", {"starting_price": "150.00"}, format="json").data["starting_price"] == "150.00"
    c.post(f"/api/auctions/{aid}/publish/")
    assert c.patch(f"/api/auctions/{aid}/", {"starting_price": "200.00"}, format="json").status_code == 400


def test_patch_revalidates_reserve(seller, lot):
    c = api(seller)
    aid = create(c, lot, reserve_price="150.00").data["id"]
    assert c.patch(f"/api/auctions/{aid}/", {"starting_price": "200.00"}, format="json").status_code == 400


# ---------- cancel ----------
def test_cancel_rules(seller, lot):
    c = api(seller)
    aid = create(c, lot, publish=True).data["id"]
    Auction.objects.filter(pk=aid).update(bid_count=1)
    assert c.post(f"/api/auctions/{aid}/cancel/").status_code == 400
    Auction.objects.filter(pk=aid).update(bid_count=0)
    res = c.post(f"/api/auctions/{aid}/cancel/")
    assert res.status_code == 200 and res.data["status"] == "cancelled"
    assert c.post(f"/api/auctions/{aid}/cancel/").status_code == 400


# ---------- closing ----------
def bid_on(a, buyer, price):
    Auction.objects.filter(pk=a.pk).update(current_price=price, current_bidder=buyer, bid_count=1)


def closed(a, status_now=None):
    a.refresh_from_db()
    return a


def test_close_sold_when_reserve_met(seller, lot):
    buyer = user("b@example.com", Role.BUYER)
    a = make_auction(lot, reserve_price=Decimal("150"), end_time=timezone.now() - timedelta(seconds=1))
    bid_on(a, buyer, Decimal("150.00"))
    assert services.close_auction(a.pk) == "closed"
    a = closed(a)
    assert (a.status, a.outcome, a.winner_id) == (Status.ENDED, Outcome.SOLD, buyer.id)


def test_close_unsold_when_reserve_not_met(seller, lot):
    buyer = user("b@example.com", Role.BUYER)
    a = make_auction(lot, reserve_price=Decimal("500"), end_time=timezone.now() - timedelta(seconds=1))
    bid_on(a, buyer, Decimal("200.00"))
    services.close_auction(a.pk)
    a = closed(a)
    assert (a.status, a.outcome, a.winner_id) == (Status.ENDED, Outcome.UNSOLD, None)


def test_close_unsold_without_bids_and_sold_without_reserve(seller, lot):
    buyer = user("b@example.com", Role.BUYER)
    a = make_auction(lot, end_time=timezone.now() - timedelta(seconds=1))
    services.close_auction(a.pk)
    assert closed(a).outcome == Outcome.UNSOLD
    lot2 = make_lot(seller, title="Door")
    b = make_auction(lot2, end_time=timezone.now() - timedelta(seconds=1))
    bid_on(b, buyer, Decimal("105.00"))
    services.close_auction(b.pk)
    assert closed(b).outcome == Outcome.SOLD


def test_close_is_idempotent(seller, lot):
    buyer = user("b@example.com", Role.BUYER)
    a = make_auction(lot, end_time=timezone.now() - timedelta(seconds=1))
    bid_on(a, buyer, Decimal("105.00"))
    assert services.close_auction(a.pk) == "closed"
    before = closed(a)
    assert services.close_auction(a.pk) == "noop"
    after = closed(a)
    assert (before.status, before.outcome, before.winner_id) == (after.status, after.outcome, after.winner_id)
    assert services.close_auction(999999) == "noop"


def test_close_reschedules_when_end_extended(seller, lot, scheduled):
    a = make_auction(lot, end_time=timezone.now() + timedelta(minutes=2))
    assert services.close_auction(a.pk) == "rescheduled"
    assert closed(a).status == Status.LIVE and scheduled["close"] == [a.pk]


def test_start_auction_idempotent(seller, lot):
    a = make_auction(lot, status=Status.SCHEDULED, start_time=timezone.now() - timedelta(seconds=1))
    assert services.start_auction(a.pk) is True
    assert services.start_auction(a.pk) is False
    assert closed(a).status == Status.LIVE


def test_sweep_starts_due_and_closes_overdue(seller):
    now = timezone.now()
    due = make_auction(make_lot(seller, title="A"), status=Status.SCHEDULED,
                       start_time=now - timedelta(minutes=1), end_time=now + timedelta(hours=1))
    overdue = make_auction(make_lot(seller, title="B"), end_time=now - timedelta(minutes=1))
    future = make_auction(make_lot(seller, title="C"), status=Status.SCHEDULED,
                          start_time=now + timedelta(hours=1), end_time=now + timedelta(hours=2))
    assert services.sweep() == {"started": 1, "closed": 1}
    assert closed(due).status == Status.LIVE
    assert closed(overdue).status == Status.ENDED
    assert closed(future).status == Status.SCHEDULED


# ---------- public API ----------
def test_public_list_and_detail_hide_reserve_and_drafts(seller, lot):
    live = make_auction(lot, reserve_price=Decimal("300"))
    make_auction(make_lot(seller, title="Draft"), status=Status.DRAFT)
    make_auction(make_lot(seller, title="Gone"), status=Status.CANCELLED)
    res = api().get("/api/auctions/")
    assert res.status_code == 200 and res.data["count"] == 1
    item = res.data["results"][0]
    assert item["lot"]["cover_thumb"] and "reserve_price" not in item and item["reserve_met"] is False
    assert item["time_remaining"] > 0
    detail = api().get(f"/api/auctions/{live.pk}/")
    assert detail.status_code == 200
    assert "reserve_price" not in detail.data and detail.data["reserve_met"] is False
    assert detail.data["seller"]["company_name"] == "Acme" and len(detail.data["lot"]["images"]) == 2
    assert detail.data["bids"] == [] and detail.data["min_next_bid"] == "100.00"
    # owner sees the reserve; drafts are owner-only
    assert api(seller).get(f"/api/auctions/{live.pk}/").data["reserve_price"] == "300.00"
    draft = Auction.objects.get(lot__title="Draft")
    assert api().get(f"/api/auctions/{draft.pk}/").status_code == 404
    assert api(seller).get(f"/api/auctions/{draft.pk}/").status_code == 200


def test_filters_search_and_ordering(seller):
    now = timezone.now()
    a = make_auction(make_lot(seller, title="Alpha turbo"), end_time=now + timedelta(hours=5), current_price=Decimal("300"))
    b = make_auction(make_lot(seller, title="Beta door"), end_time=now + timedelta(hours=1))
    ended = make_auction(make_lot(seller, title="Old"), status=Status.ENDED, start_time=now - timedelta(hours=3), end_time=now - timedelta(hours=1))
    Lot.objects.filter(title="Beta door").update(category="body")
    c = api()
    ids = lambda q: [r["id"] for r in c.get(f"/api/auctions/{q}").data["results"]]
    assert ids("") == [b.pk, a.pk, ended.pk]  # ending soonest first, ended last
    assert ids("?status=ended") == [ended.pk]
    assert ids("?category=body") == [b.pk]
    assert ids("?search=turbo") == [a.pk]
    assert ids("?ordering=price_desc")[0] == a.pk
    assert ids("?ordering=price_asc")[-1] == a.pk
    assert ids("?ordering=newest")[0] == ended.pk


def test_mask_name():
    assert services.mask_name("John Smith") == "J*** S."
    assert services.mask_name("Madonna") == "M***"
    assert services.mask_name("") == "Anonymous"
