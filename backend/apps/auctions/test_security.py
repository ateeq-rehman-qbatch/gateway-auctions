"""Security and privacy guarantees: secrets never leak, identities are masked, abuse is throttled."""
import json
import os
from datetime import timedelta
import subprocess
import sys
from decimal import Decimal

import pytest
from asgiref.sync import sync_to_async
from channels.testing import WebsocketCommunicator
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Role
from apps.auctions import services
from apps.auctions.consumers import AuctionConsumer
from apps.auctions.models import Auction, Bid

from .tests import api, make_auction, make_lot, tmp_media, user  # noqa: F401

pytestmark = pytest.mark.django_db
RESERVE = "777.77"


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
def staff():
    u = user("staff@example.com", Role.BUYER)
    u.is_staff = True
    u.save()
    return u


@pytest.fixture
def auction(seller):
    return make_auction(make_lot(seller), reserve_price=Decimal(RESERVE))


def dump(res) -> str:
    return json.dumps(res.json() if hasattr(res, "json") else res.data)


# ---------- reserve price secrecy ----------
def test_reserve_price_never_in_public_or_bidder_responses(auction, seller, buyer):
    services.place_bid(auction.pk, buyer, Decimal("100"))
    bid = api(buyer).post(f"/api/auctions/{auction.pk}/bids/", {"amount": "999"}, format="json")
    for who in (None, buyer):
        c = api(who)
        for path in (
            "/api/auctions/", f"/api/auctions/{auction.pk}/", f"/api/auctions/{auction.pk}/bids/",
            "/api/lots/", f"/api/lots/{auction.lot_id}/",
        ):
            res = c.get(path)
            body = dump(res)
            assert "reserve_price" not in body and RESERVE not in body, (who, path)
    for path in ("/api/me/bids/",):
        assert RESERVE not in dump(api(buyer).get(path))
    assert RESERVE not in dump(bid) and "reserve_price" not in dump(bid)
    # reserve_met is a boolean only
    assert api().get(f"/api/auctions/{auction.pk}/").data["reserve_met"] in (True, False)


def test_reserve_price_is_visible_only_to_the_owner(auction, seller):
    assert api(seller).get(f"/api/auctions/{auction.pk}/").data["reserve_price"] == RESERVE


@pytest.mark.django_db(transaction=True)
def test_reserve_price_never_in_websocket_messages(seller, buyer, buyer2):
    a = make_auction(make_lot(seller), reserve_price=Decimal(RESERVE))

    async def scenario():
        c = WebsocketCommunicator(AuctionConsumer.as_asgi(), f"/ws/auctions/{a.pk}/")
        c.scope["url_route"] = {"kwargs": {"auction_id": a.pk}}
        assert (await c.connect())[0]
        seen = [await c.receive_json_from()]
        await sync_to_async(services.place_bid)(a.pk, buyer, Decimal("100"))
        seen.append(await c.receive_json_from(timeout=3))
        await sync_to_async(Auction.objects.filter(pk=a.pk).update)(end_time=timezone.now() - timedelta(seconds=1))
        await sync_to_async(services.close_auction)(a.pk)
        seen.append(await c.receive_json_from(timeout=3))
        await c.disconnect()
        return seen

    from asgiref.sync import async_to_sync

    messages = async_to_sync(scenario)()
    assert [m["type"] for m in messages] == ["snapshot", "bid_placed", "auction_ended"]
    for m in messages:
        assert "reserve_price" not in json.dumps(m) and RESERVE not in json.dumps(m)


# ---------- identity masking ----------
def names(res):
    return [b["bidder"] for b in (res.data["results"] if "results" in res.data else res.data["bids"])]


def test_bidder_identity_masked_except_for_self_and_staff(auction, buyer, buyer2, staff):
    services.place_bid(auction.pk, buyer, Decimal("100"))
    services.place_bid(auction.pk, buyer2, Decimal("105"))
    url = f"/api/auctions/{auction.pk}/bids/"
    detail = f"/api/auctions/{auction.pk}/"
    assert names(api().get(url)) == ["C*** J.", "B*** B."]
    assert names(api().get(detail)) == ["C*** J.", "B*** B."]
    assert names(api(buyer).get(url)) == ["C*** J.", "Bea Buyer"]      # own bid is un-masked
    assert names(api(buyer2).get(detail)) == ["Carl Jones", "B*** B."]
    assert names(api(staff).get(url)) == ["Carl Jones", "Bea Buyer"]
    assert names(api(staff).get(detail)) == ["Carl Jones", "Bea Buyer"]
    res = api(buyer).post(url, {"amount": "110"}, format="json")
    assert res.data["bid"]["bidder"] == "Bea Buyer"
    assert [b["bidder"] for b in res.data["auction"]["bids"]] == ["Bea Buyer", "C*** J.", "Bea Buyer"]  # snapshot is viewer-aware
    assert "email" not in dump(api().get(url))


@pytest.mark.django_db(transaction=True)
def test_websocket_masks_identities_per_viewer(seller, buyer, buyer2, staff):
    a = make_auction(make_lot(seller))

    def comm(token=None):
        c = WebsocketCommunicator(AuctionConsumer.as_asgi(), f"/ws/auctions/{a.pk}/" + (f"?token={token}" if token else ""))
        c.scope["url_route"] = {"kwargs": {"auction_id": a.pk}}
        return c

    async def scenario():
        anon, mine, other, boss = comm(), comm(str(AccessToken.for_user(buyer))), comm(str(AccessToken.for_user(buyer2))), comm(str(AccessToken.for_user(staff)))
        for c in (anon, mine, other, boss):
            assert (await c.connect())[0]
            await c.receive_json_from()
        await sync_to_async(services.place_bid)(a.pk, buyer, Decimal("100"))
        got = {}
        for key, c in (("anon", anon), ("mine", mine), ("other", other), ("staff", boss)):
            ev = await c.receive_json_from(timeout=3)
            got[key] = (ev["bidder"], ev["bid"]["bidder"])
            assert "_bidder_name" not in ev and "_bidder_id" not in ev
        # a late joiner's snapshot is masked the same way
        late = comm(str(AccessToken.for_user(buyer)))
        await late.connect()
        snap = await late.receive_json_from()
        for c in (anon, mine, other, boss, late):
            await c.disconnect()
        return got, snap["bids"][0]["bidder"]

    from asgiref.sync import async_to_sync

    got, late_name = async_to_sync(scenario)()
    assert got["anon"] == got["other"] == ("B*** B.", "B*** B.")
    assert got["mine"] == got["staff"] == ("Bea Buyer", "Bea Buyer")
    assert late_name == "Bea Buyer"


@pytest.mark.django_db(transaction=True)
def test_websocket_rejects_foreign_origin():
    from asgiref.sync import async_to_sync

    from config.asgi import application

    async def attempt(origin):
        c = WebsocketCommunicator(application, "/ws/auctions/1/", headers=[(b"origin", origin)])
        connected, _ = await c.connect()
        if connected:
            await c.disconnect()
        return connected

    assert async_to_sync(attempt)(b"https://evil.example.com") is False


# ---------- throttling ----------
def test_login_is_rate_limited(buyer):
    c = api()
    codes = [c.post("/api/auth/login/", {"email": "b@example.com", "password": "wrong"}, format="json").status_code for _ in range(11)]
    assert codes[:10] == [401] * 10 and codes[10] == 429


def test_register_is_rate_limited():
    c = api()
    codes = [c.post("/api/auth/register/", {}, format="json").status_code for _ in range(11)]
    assert 429 not in codes[:10] and codes[10] == 429


def test_bids_are_limited_per_user_and_reads_are_free(auction, buyer, buyer2):
    c = api(buyer)
    url = f"/api/auctions/{auction.pk}/bids/"
    codes = [c.post(url, {"amount": "1"}, format="json").status_code for _ in range(31)]
    assert 429 not in codes[:30] and codes[30] == 429
    assert c.get(url).status_code == 200                                      # reading is not throttled
    assert api(buyer2).post(url, {"amount": "100"}, format="json").status_code == 201  # other users unaffected


# ---------- database constraints ----------
def test_db_rejects_non_positive_bid_and_inverted_times(auction, buyer):
    with pytest.raises(IntegrityError), transaction.atomic():
        Bid.objects.create(auction=auction, bidder=buyer, amount=Decimal("0"))
    with pytest.raises(IntegrityError), transaction.atomic():
        Auction.objects.filter(pk=auction.pk).update(end_time=auction.start_time)


# ---------- production settings ----------
def _settings(env: dict) -> subprocess.CompletedProcess:
    code = (
        "import json, config.settings as s;"
        "print(json.dumps({k: getattr(s, k, None) for k in ['SESSION_COOKIE_SECURE','CSRF_COOKIE_SECURE',"
        "'SECURE_HSTS_SECONDS','SECURE_SSL_REDIRECT','CORS_ALLOW_ALL_ORIGINS','CORS_ALLOWED_ORIGINS','CSRF_TRUSTED_ORIGINS']}))"
    )
    base = {k: v for k, v in os.environ.items() if k not in ("DEBUG", "SECRET_KEY")}
    return subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, env={**base, **env},
                          cwd=os.path.dirname(os.path.dirname(os.path.dirname(__file__))))


def test_production_settings_are_hardened():
    res = _settings({"DEBUG": "False", "SECRET_KEY": "x" * 50, "CORS_ALLOWED_ORIGINS": "https://app.example.com"})
    assert res.returncode == 0, res.stderr
    s = json.loads(res.stdout)
    assert s["SESSION_COOKIE_SECURE"] and s["CSRF_COOKIE_SECURE"] and s["SECURE_SSL_REDIRECT"]
    assert s["SECURE_HSTS_SECONDS"] >= 31536000 and s["CORS_ALLOW_ALL_ORIGINS"] is False
    assert s["CORS_ALLOWED_ORIGINS"] == s["CSRF_TRUSTED_ORIGINS"] == ["https://app.example.com"]


def test_production_refuses_the_default_secret_key():
    res = _settings({"DEBUG": "False"})
    assert res.returncode != 0 and "SECRET_KEY" in res.stderr


# ---------- websocket origin ----------
def test_ws_origins_follow_cors_origins():
    res = subprocess.run(
        [sys.executable, "-c", "import config.settings as s; print(s.WS_ALLOWED_ORIGINS)"],
        capture_output=True, text=True, cwd=os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
        env={**{k: v for k, v in os.environ.items() if k != "DEBUG"}, "DEBUG": "True",
             "CORS_ALLOWED_ORIGINS": "https://app.vercel.app", "WS_EXTRA_ALLOWED_ORIGINS": "https://*.vercel.app"},
    )
    assert res.returncode == 0, res.stderr
    assert eval(res.stdout) == ["https://app.vercel.app", "https://*.vercel.app"]
