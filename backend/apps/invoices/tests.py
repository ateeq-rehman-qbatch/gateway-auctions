import threading
from datetime import timedelta
from decimal import Decimal

import pytest
from django.db import connection
from django.utils import timezone

from apps.accounts.models import Role
from apps.auctions import services as auction_services
from apps.auctions.models import Auction, Outcome
from apps.auctions.tests import api, make_auction, make_lot, user  # noqa: F401
from apps.invoices import services, tasks
from apps.invoices.models import Invoice, InvoiceCounter, next_invoice_number

pytestmark = pytest.mark.django_db
D = Decimal


@pytest.fixture(autouse=True)
def private_media(settings, tmp_path):
    settings.PRIVATE_MEDIA_ROOT = str(tmp_path / "private")
    settings.MEDIA_ROOT = str(tmp_path / "media")


@pytest.fixture
def seller():
    return user("s@example.com")


@pytest.fixture
def buyer():
    return user("b@example.com", Role.BUYER)


@pytest.fixture
def other():
    return user("o@example.com", Role.BUYER)


@pytest.fixture
def staff():
    u = user("staff@example.com", Role.BUYER)
    u.is_staff = True
    u.save()
    return u


def sold_auction(seller, buyer, price="100.00", vat=20, **over):
    lot = make_lot(seller)
    lot.vat_rate = vat
    lot.save()
    a = make_auction(lot, end_time=timezone.now() - timedelta(minutes=1), **over)
    a.current_price, a.current_bidder, a.bid_count = D(price), buyer, 1
    a.save()
    assert auction_services.close_auction(a.pk) == "closed"
    a.refresh_from_db()
    return a


@pytest.fixture
def sold(seller, buyer):
    return sold_auction(seller, buyer)


@pytest.fixture
def invoice(sold):
    return services.generate_invoice(sold.pk)


# ---------- calculation ----------
@pytest.mark.parametrize("hammer,vat,premium,net,vat_amt,total", [
    ("100.00", 0, "10.00", "110.00", "0.00", "110.00"),
    ("100.00", 5, "10.00", "110.00", "5.50", "115.50"),
    ("100.00", 20, "10.00", "110.00", "22.00", "132.00"),
    ("70.00", 20, "7.00", "77.00", "15.40", "92.40"),
    ("0.05", 20, "0.01", "0.06", "0.01", "0.07"),      # 0.005 -> 0.01 and 0.012 -> 0.01
    ("33.33", 20, "3.33", "36.66", "7.33", "43.99"),   # 3.333 -> 3.33; 7.332 -> 7.33
    ("12.45", 5, "1.25", "13.70", "0.69", "14.39"),    # 1.245 -> 1.25 (half up, not bankers); 0.685 -> 0.69
    ("1234567.89", 20, "123456.79", "1358024.68", "271604.94", "1629629.62"),
])
def test_calculation(hammer, vat, premium, net, vat_amt, total):
    r = services.calculate_invoice(D(hammer), D("10.00"), vat)
    assert (r.premium_amount, r.net, r.vat_amount, r.total) == (D(premium), D(net), D(vat_amt), D(total))
    assert all(isinstance(x, Decimal) for x in r)


def test_calculation_zero_premium_and_negative():
    r = services.calculate_invoice(D("50"), D("0"), 20)
    assert (r.premium_amount, r.vat_amount, r.total) == (D("0.00"), D("10.00"), D("60.00"))
    with pytest.raises(ValueError):
        services.calculate_invoice(D("-1"), D("10"), 20)


# ---------- numbering ----------
def test_sequential_numbering(settings):
    year = timezone.now().year
    assert [next_invoice_number(year) for _ in range(3)] == [f"GA-{year}-00000{i}" for i in (1, 2, 3)]
    assert next_invoice_number(year + 1) == f"GA-{year + 1}-000001"  # per-year sequence
    settings.INVOICE_PREFIX = "XX"
    assert next_invoice_number(year) == f"XX-{year}-000004"


def test_numbers_unique_across_invoices(seller, buyer):
    numbers = [services.generate_invoice(sold_auction(seller, buyer).pk).number for _ in range(3)]
    assert len(set(numbers)) == 3 and numbers == sorted(numbers)


@pytest.mark.django_db(transaction=True)
def test_numbering_is_safe_under_concurrency():
    year = timezone.now().year
    out, errors = [], []

    def work():
        try:
            out.append(next_invoice_number(year))
        except Exception as e:  # noqa: BLE001
            errors.append(e)
        finally:
            connection.close()

    threads = [threading.Thread(target=work) for _ in range(8)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert not errors and len(set(out)) == 8
    assert InvoiceCounter.objects.get(year=year).last_number == 8


# ---------- generation ----------
def test_close_auction_enqueues_invoice_only_when_sold(seller, buyer, scheduled):
    a = sold_auction(seller, buyer)
    assert scheduled["invoice"] == [a.pk] and a.outcome == Outcome.SOLD and a.winner == buyer


def test_unsold_auction_creates_no_invoice(seller, buyer, scheduled):
    # no bids
    lot = make_lot(seller)
    a = make_auction(lot, end_time=timezone.now() - timedelta(minutes=1))
    auction_services.close_auction(a.pk)
    # bid below reserve
    lot2 = make_lot(seller, title="Other")
    b = make_auction(lot2, end_time=timezone.now() - timedelta(minutes=1), reserve_price=D("500"))
    b.current_price, b.current_bidder, b.bid_count = D("150"), buyer, 1
    b.save()
    auction_services.close_auction(b.pk)
    for x in (a, b):
        x.refresh_from_db()
        assert x.outcome == Outcome.UNSOLD and x.winner is None
        assert services.generate_invoice(x.pk) is None
    assert scheduled["invoice"] == [] and Invoice.objects.count() == 0


def test_generate_creates_invoice_with_snapshot_and_pdf(sold, seller, buyer, invoice):
    assert invoice.number == f"GA-{timezone.now().year}-000001"
    assert (invoice.buyer, invoice.seller, invoice.auction) == (buyer, seller, sold)
    assert (invoice.hammer_price, invoice.premium_percent, invoice.premium_amount) == (D("100.00"), D("10.00"), D("10.00"))
    assert (invoice.vat_rate, invoice.vat_amount, invoice.total) == (D("20.00"), D("22.00"), D("132.00"))
    assert invoice.due_date == (invoice.issued_at + timedelta(days=7)).date()
    assert invoice.seller_company == "Acme" and invoice.lot_title == "Turbo"
    assert invoice.generated_at and invoice.pdf_file.name.startswith("invoices/")
    with invoice.pdf_file.open("rb") as f:
        assert f.read(5) == b"%PDF-"


def test_generation_is_idempotent(sold, invoice):
    stored = invoice.pdf_file.name
    again = services.generate_invoice(sold.pk)
    assert again.pk == invoice.pk and again.pdf_file.name == stored
    assert tasks.generate_invoice.apply(args=[sold.pk]).get() == invoice.pk
    assert Invoice.objects.count() == 1 and InvoiceCounter.objects.get().last_number == 1


def test_snapshot_survives_later_changes(sold, seller, buyer, invoice):
    buyer.full_name = "Changed Name"
    buyer.save()
    seller.company_name = "Renamed Ltd"
    seller.save()
    sold.lot.title = "New title"
    sold.lot.save()
    inv = Invoice.objects.get(pk=invoice.pk)
    assert (inv.buyer_name, inv.seller_company, inv.lot_title) == ("Bea Buyer", "Acme", "Turbo")


def test_failed_render_is_completed_on_retry(sold, monkeypatch):
    def boom(_):
        raise RuntimeError("render failed")

    monkeypatch.setattr(services, "render_pdf", boom)
    with pytest.raises(RuntimeError):
        services.generate_invoice(sold.pk)
    inv = Invoice.objects.get()
    assert not inv.pdf_ready  # row kept, number not wasted
    monkeypatch.undo()
    done = services.generate_invoice(sold.pk)
    assert done.pk == inv.pk and done.pdf_ready and Invoice.objects.count() == 1


def test_task_retries_up_to_three_times():
    assert tasks.generate_invoice.max_retries == 3
    assert tasks.generate_invoice.retry_backoff is True


def test_sweep_requeues_sold_auctions_missing_invoices(sold, monkeypatch):
    Auction.objects.filter(pk=sold.pk).update(updated_at=timezone.now() - timedelta(minutes=5))
    queued = []
    monkeypatch.setattr(tasks.generate_invoice, "delay", lambda pk: queued.append(pk))
    assert tasks.sweep_invoices() == 1 and queued == [sold.pk]


# ---------- API ----------
def get(u, path):
    return api(u).get(path)


def test_list_scoping(sold, seller, buyer, other, staff, invoice):
    assert [i["id"] for i in get(buyer, "/api/invoices/").data["results"]] == [invoice.id]
    assert [i["id"] for i in get(seller, "/api/invoices/").data["results"]] == [invoice.id]
    assert get(other, "/api/invoices/").data["results"] == []
    assert get(staff, "/api/invoices/").data["count"] == 1
    assert get(buyer, f"/api/invoices/?auction={sold.pk}").data["count"] == 1
    assert get(buyer, "/api/invoices/?auction=99999").data["count"] == 0
    assert api().get("/api/invoices/").status_code == 401


def test_list_is_paginated(seller, buyer):
    for _ in range(13):
        services.generate_invoice(sold_auction(seller, buyer).pk)
    data = get(buyer, "/api/invoices/").data
    assert data["count"] == 13 and len(data["results"]) == 12 and data["next"]


def test_detail_json(invoice, buyer):
    d = get(buyer, f"/api/invoices/{invoice.id}/").data
    assert d["number"] == invoice.number and d["total"] == "132.00" and d["net_amount"] == "110.00"
    assert d["pdf_ready"] and d["download_url"] == f"/api/invoices/{invoice.id}/download/"


@pytest.mark.parametrize("who,expected", [
    ("buyer", 200), ("seller", 200), ("staff", 200), ("other", 403), ("anon", 401),
])
def test_download_permission_matrix(invoice, seller, buyer, other, staff, who, expected):
    u = {"buyer": buyer, "seller": seller, "staff": staff, "other": other, "anon": None}[who]
    res = get(u, f"/api/invoices/{invoice.id}/download/")
    assert res.status_code == expected
    if expected == 200:
        body = b"".join(res.streaming_content)
        assert body.startswith(b"%PDF")
        assert res["Content-Type"] == "application/pdf"
        assert res["Content-Disposition"] == f'attachment; filename="{invoice.number}.pdf"'


def test_detail_forbidden_for_strangers(invoice, other):
    assert get(other, f"/api/invoices/{invoice.id}/").status_code == 403


def test_download_404_while_pdf_not_ready(sold, buyer):
    inv = services.create_invoice(sold.pk)
    assert get(buyer, f"/api/invoices/{inv.id}/").data["pdf_ready"] is False
    assert get(buyer, f"/api/invoices/{inv.id}/download/").status_code == 404


def test_regenerate_staff_only(invoice, buyer, seller, staff):
    url = f"/api/invoices/{invoice.id}/regenerate/"
    before = invoice.pdf_file.name
    assert api(buyer).post(url).status_code == 403
    assert api(seller).post(url).status_code == 403
    assert api().post(url).status_code == 401
    res = api(staff).post(url)
    assert res.status_code == 200 and res.data["number"] == invoice.number
    invoice.refresh_from_db()
    with invoice.pdf_file.open("rb") as f:
        assert f.read(4) == b"%PDF"
    assert invoice.total == D("132.00") and Invoice.objects.count() == 1
    assert before  # file replaced, not duplicated
    assert len(list(invoice.pdf_file.storage.listdir("invoices/%s/%02d" % (invoice.issued_at.year, invoice.issued_at.month))[1])) == 1


def test_invoices_are_not_under_public_media(invoice, settings):
    assert not invoice.pdf_file.path.startswith(settings.MEDIA_ROOT)


def test_admin_is_read_only(invoice, staff, client):
    staff.is_superuser = True
    staff.save()
    client.force_login(staff)
    assert client.get("/admin/invoices/invoice/").status_code == 200
    page = client.get(f"/admin/invoices/invoice/{invoice.pk}/change/")
    assert page.status_code == 200 and f"{invoice.pk}/pdf/" in page.content.decode()
    assert client.get(f"/admin/invoices/invoice/{invoice.pk}/pdf/").status_code == 200
    assert client.get("/admin/invoices/invoice/add/").status_code == 403


def test_invoice_pdfs_are_not_served_from_media(invoice, buyer, client, settings):
    with pytest.raises(ValueError):
        invoice.pdf_file.url  # no public URL exists
    for path in (f"{settings.MEDIA_URL}{invoice.pdf_file.name}", f"/{invoice.pdf_file.name}"):
        assert client.get(path).status_code == 404
    assert get(buyer, f"/api/invoices/{invoice.id}/download/").status_code == 200  # only the checked endpoint
