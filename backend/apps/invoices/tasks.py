import logging

from celery import shared_task
from django.db.models import Q
from django.utils import timezone

from . import services

log = logging.getLogger(__name__)


@shared_task(
    name="invoices.generate_invoice",
    autoretry_for=(Exception,),
    retry_backoff=True,  # 1s, 2s, 4s ...
    retry_backoff_max=60,
    retry_jitter=True,
    retry_kwargs={"max_retries": 3},
)
def generate_invoice(auction_id: int) -> int | None:
    invoice = services.generate_invoice(auction_id)
    return invoice.pk if invoice else None


@shared_task(name="invoices.sweep")
def sweep_invoices() -> int:
    """Safety net: sold auctions whose invoice (or PDF) is still missing after a minute."""
    from datetime import timedelta

    from apps.auctions.models import Auction, Outcome, Status

    cutoff = timezone.now() - timedelta(minutes=1)
    pending = Auction.objects.filter(
        Q(invoice__isnull=True) | Q(invoice__pdf_file=""),
        status=Status.ENDED, outcome=Outcome.SOLD, updated_at__lte=cutoff,
    )
    ids = list(pending.values_list("pk", flat=True).distinct())
    for pk in ids:
        generate_invoice.delay(pk)
    if ids:
        log.warning("Invoice sweep re-queued auctions: %s", ids)
    return len(ids)
