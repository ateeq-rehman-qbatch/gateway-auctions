import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.lots.models import Lot, LotImage


@pytest.fixture(autouse=True)
def tmp_media(settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)


pytestmark = pytest.mark.django_db


def img(name="a.jpg", fmt="JPEG", size=(1200, 900)):
    buf = io.BytesIO()
    Image.new("RGB", size, "red").save(buf, format=fmt)
    ctype = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp", "GIF": "image/gif"}[fmt]
    return SimpleUploadedFile(name, buf.getvalue(), content_type=ctype)


def make_user(email, role=Role.SELLER, **kw):
    return User.objects.create_user(email=email, password="x", full_name=email, role=role,
                                    company_name="Acme" if role == Role.SELLER else "", **kw)


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def seller():
    return make_user("s@example.com")


@pytest.fixture
def sc(seller):
    return client_for(seller)


def body(n, **over):
    data = {"title": "Turbo", "description": "Good", "category": "engine",
            "condition": "used", "vat_rate": "20", "images": [img(f"{i}.jpg") for i in range(n)]}
    data.update(over)
    return data


def post(c, n, **over):
    return c.post("/api/lots/", body(n, **over), format="multipart")


@pytest.mark.parametrize("n,ok", [(0, False), (1, False), (2, True), (3, True), (4, False)])
def test_create_image_count(sc, n, ok):
    res = post(sc, n)
    assert (res.status_code == 201) is ok
    if not ok:
        assert res.status_code == 400 and "images" in res.data


def test_create_produces_derivatives(sc):
    res = post(sc, 2)
    assert len(res.data["images"]) == 2
    first = LotImage.objects.filter(lot_id=res.data["id"]).first()
    with Image.open(first.web.path) as w, Image.open(first.thumb.path) as t, Image.open(first.image.path) as o:
        assert w.width == 800 and t.width == 300 and o.width == 1200


def test_wrong_file_type(sc):
    data = body(2)
    data["images"][1] = img("c.gif", "GIF")
    res = sc.post("/api/lots/", data, format="multipart")
    assert res.status_code == 400 and "images" in res.data


def test_not_an_image(sc):
    data = body(2)
    data["images"][0] = SimpleUploadedFile("x.jpg", b"not an image", content_type="image/jpeg")
    assert sc.post("/api/lots/", data, format="multipart").status_code == 400


def test_png_and_webp_ok(sc):
    data = body(2)
    data["images"] = [img("a.png", "PNG"), img("b.webp", "WEBP")]
    assert sc.post("/api/lots/", data, format="multipart").status_code == 201


def test_too_large(sc, monkeypatch):
    monkeypatch.setattr("apps.lots.serializers.MAX_IMAGE_BYTES", 100)
    assert post(sc, 2).status_code == 400


def test_buyer_and_anonymous_cannot_create(seller):
    buyer = make_user("b@example.com", Role.BUYER)
    assert post(client_for(buyer), 2).status_code == 403
    assert post(APIClient(), 2).status_code == 401


def test_lot_number_auto_increment_per_seller(sc):
    other = client_for(make_user("o@example.com"))
    nums = [post(sc, 2).data["lot_number"] for _ in range(3)]
    assert nums == [1, 2, 3]
    assert post(other, 2).data["lot_number"] == 1


def test_defaults_vat_20(sc):
    data = body(2)
    del data["vat_rate"]
    assert sc.post("/api/lots/", data, format="multipart").data["vat_rate"] == 20


def test_invalid_vat(sc):
    assert post(sc, 2, vat_rate="7").status_code == 400


def test_owner_only_update_delete(sc):
    lot_id = post(sc, 2).data["id"]
    other = client_for(make_user("o@example.com"))
    assert other.patch(f"/api/lots/{lot_id}/", {"title": "x"}, format="json").status_code in (403, 404)
    assert other.delete(f"/api/lots/{lot_id}/").status_code in (403, 404)
    assert sc.patch(f"/api/lots/{lot_id}/", {"title": "New"}, format="json").data["title"] == "New"
    assert sc.delete(f"/api/lots/{lot_id}/").status_code == 204
    assert not Lot.objects.filter(pk=lot_id).exists()


def test_update_images_within_limits(sc):
    res = post(sc, 3)
    lot_id, ids = res.data["id"], [i["id"] for i in res.data["images"]]
    url = f"/api/lots/{lot_id}/"
    # remove two -> 1 left: rejected
    assert sc.patch(url, {"remove_image_ids": ids[:2]}, format="json").status_code == 400
    # remove one -> 2 left: ok
    assert sc.patch(url, {"remove_image_ids": ids[:1]}, format="json").status_code == 200
    # add one -> 3: ok; add two more -> 5: rejected
    assert sc.patch(url, {"images": [img()]}, format="multipart").status_code == 200
    assert sc.patch(url, {"images": [img(), img()]}, format="multipart").status_code == 400
    assert LotImage.objects.filter(lot_id=lot_id).count() == 3


def test_update_layout_reorders(sc):
    res = post(sc, 3)
    ids = [i["id"] for i in res.data["images"]]
    out = sc.patch(f"/api/lots/{res.data['id']}/",
                   {"image_layout": f"[{ids[2]},{ids[0]},{ids[1]}]"}, format="multipart")
    assert out.status_code == 200
    assert [i["id"] for i in out.data["images"]] == [ids[2], ids[0], ids[1]]


def test_list_hides_lots_without_public_auction_but_mine_shows(sc):
    post(sc, 2)
    anon = APIClient()
    assert anon.get("/api/lots/").data["count"] == 0
    assert anon.get("/api/lots/?mine=true").status_code == 401
    assert sc.get("/api/lots/?mine=true").data["count"] == 1


def test_mine_filters_and_search(sc):
    post(sc, 2, title="Alpha turbo", part_number="PN-1", category="engine")
    post(sc, 2, title="Beta door", part_number="PN-2", category="body", condition="new")
    assert sc.get("/api/lots/?mine=true&category=body").data["count"] == 1
    assert sc.get("/api/lots/?mine=true&condition=new").data["count"] == 1
    assert sc.get("/api/lots/?mine=true&search=PN-1").data["count"] == 1
    assert sc.get("/api/lots/?mine=true&search=turbo").data["count"] == 1


def test_detail_visibility(sc):
    lot_id = post(sc, 2).data["id"]
    assert sc.get(f"/api/lots/{lot_id}/").status_code == 200  # owner
    assert APIClient().get(f"/api/lots/{lot_id}/").status_code == 404  # no public auction yet


@pytest.mark.parametrize("status", ["live", "ended"])
def test_locked_lot_rules(sc, monkeypatch, status):
    lot_id = post(sc, 2).data["id"]
    monkeypatch.setattr("apps.lots.serializers.get_auction_status", lambda lot: status)
    monkeypatch.setattr("apps.lots.views.get_auction_status", lambda lot: status)
    monkeypatch.setattr("apps.lots.services.get_auction_status", lambda lot: status)
    url = f"/api/lots/{lot_id}/"
    assert sc.delete(url).status_code == 409
    assert sc.patch(url, {"vat_rate": 5}, format="json").status_code == 400
    assert sc.patch(url, {"title": "Changed"}, format="json").status_code == 400
    assert sc.patch(url, {"description": "typo fixed"}, format="json").status_code == 200
