from datetime import timedelta

from django.conf import settings
from django.db import models, transaction
from django.utils import timezone

from .storage import private_storage


def money():
    return models.DecimalField(max_digits=12, decimal_places=2)


class InvoiceCounter(models.Model):
    """One row per year; locked with select_for_update to hand out gap-free numbers."""

    year = models.PositiveIntegerField(unique=True)
    last_number = models.PositiveIntegerField(default=0)

    def __str__(self):
        return f"{self.year}: {self.last_number}"


def next_invoice_number(year: int | None = None) -> str:
    """e.g. GA-2026-000001. Must run inside the transaction that saves the invoice, so a
    rollback also rolls the counter back (no gaps, no duplicates under concurrency)."""
    year = year or timezone.now().year
    with transaction.atomic():
        InvoiceCounter.objects.get_or_create(year=year)
        counter = InvoiceCounter.objects.select_for_update().get(year=year)
        counter.last_number += 1
        counter.save(update_fields=["last_number"])
    return f"{settings.INVOICE_PREFIX}-{year}-{counter.last_number:06d}"


class Invoice(models.Model):
    number = models.CharField(max_length=30, unique=True, editable=False)
    auction = models.OneToOneField("auctions.Auction", on_delete=models.PROTECT, related_name="invoice")
    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="invoices")
    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="sales_invoices")
    issued_at = models.DateTimeField(default=timezone.now)
    due_date = models.DateField()

    # Snapshots: an invoice never changes if the user, lot or settings change later.
    buyer_name = models.CharField(max_length=150)
    buyer_email = models.EmailField()
    seller_company = models.CharField(max_length=150)
    lot_number = models.PositiveIntegerField()
    lot_title = models.CharField(max_length=200)
    hammer_price = money()
    premium_percent = models.DecimalField(max_digits=5, decimal_places=2)
    premium_amount = money()
    vat_rate = models.DecimalField(max_digits=5, decimal_places=2)
    vat_amount = money()
    total = money()

    pdf_file = models.FileField(upload_to="invoices/%Y/%m/", storage=private_storage, blank=True)
    generated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-issued_at", "-id"]

    def __str__(self):
        return self.number

    @property
    def net_amount(self):
        return self.hammer_price + self.premium_amount

    @property
    def pdf_ready(self) -> bool:
        return bool(self.pdf_file)

    @staticmethod
    def default_due_date(issued_at):
        return (issued_at + timedelta(days=settings.INVOICE_DUE_DAYS)).date()
