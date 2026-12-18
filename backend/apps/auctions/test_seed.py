import pytest
from django.core.management import call_command

from apps.accounts.models import User
from apps.auctions.models import Auction, Outcome, Status
from apps.invoices.models import Invoice
from apps.lots.models import Lot

from .tests import tmp_media  # noqa: F401

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def private_media(settings, tmp_path):
    settings.PRIVATE_MEDIA_ROOT = str(tmp_path / "private")


def test_seed_demo_is_complete_and_idempotent(scheduled):
    call_command("seed_demo")
    snapshot = (User.objects.count(), Lot.objects.count(), Auction.objects.count(), Invoice.objects.count())
    assert snapshot == (5, 12, 11, 2)
    assert User.objects.filter(role="seller").count() == 2 and User.objects.filter(role="buyer").count() == 3
    assert User.objects.get(email="buyer1@example.com").check_password("demo12345")
    assert all(2 <= lot.images.count() <= 3 for lot in Lot.objects.all())
    by_status = {s: Auction.objects.filter(status=s).count() for s in ("live", "scheduled", "ended", "draft")}
    assert by_status == {"live": 5, "scheduled": 3, "ended": 2, "draft": 1}
    assert Auction.objects.filter(status=Status.ENDED, outcome=Outcome.SOLD).count() == 2
    assert all(i.pdf_ready for i in Invoice.objects.all())

    call_command("seed_demo")  # second run changes nothing
    assert (User.objects.count(), Lot.objects.count(), Auction.objects.count(), Invoice.objects.count()) == snapshot
