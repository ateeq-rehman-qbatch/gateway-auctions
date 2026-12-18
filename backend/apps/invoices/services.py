"""Invoice business logic: pure calculation, creation (idempotent) and PDF rendering."""
from __future__ import annotations

import logging
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import NamedTuple

from django.conf import settings
from django.core.files.base import ContentFile
from django.db import IntegrityError, transaction
from django.template.loader import render_to_string
from django.utils import timezone

from apps.auctions.models import Auction, Outcome, Status

from .models import Invoice, next_invoice_number

log = logging.getLogger(__name__)

CENT = Decimal("0.01")


def money_round(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


class InvoiceAmounts(NamedTuple):
    hammer_price: Decimal
    premium_percent: Decimal
    premium_amount: Decimal
    net: Decimal
    vat_rate: Decimal
    vat_amount: Decimal
    total: Decimal


def calculate_invoice(hammer_price, premium_percent, vat_rate) -> InvoiceAmounts:
    """Pure function. premium = hammer * premium% ; net = hammer + premium ;
    VAT = net * vat% ; total = net + VAT. Decimal throughout, ROUND_HALF_UP to 2dp."""
    hammer = money_round(Decimal(str(hammer_price)))
    premium_pct = Decimal(str(premium_percent))
    vat_pct = Decimal(str(vat_rate))
    if hammer < 0 or premium_pct < 0 or vat_pct < 0:
        raise ValueError("Amounts and rates cannot be negative.")
    premium = money_round(hammer * premium_pct / 100)
    net = hammer + premium
    vat = money_round(net * vat_pct / 100)
    return InvoiceAmounts(hammer, premium_pct, premium, net, vat_pct, vat, net + vat)


def create_invoice(auction_id: int) -> Invoice | None:
    """Create the invoice row for a sold auction, or return the existing one.
    Returns None if the auction is not sold. Safe to call concurrently and repeatedly."""
    with transaction.atomic():
        auction = (
            Auction.objects.select_for_update(of=("self",))
            .select_related("lot__seller", "winner")
            .filter(pk=auction_id)
            .first()
        )
        if auction is None or auction.status != Status.ENDED or auction.outcome != Outcome.SOLD:
            return None
        if auction.winner_id is None or auction.current_price is None:
            log.error("Sold auction %s has no winner/price; no invoice created", auction_id)
            return None
        existing = Invoice.objects.filter(auction=auction).first()
        if existing:
            return existing

        lot, buyer = auction.lot, auction.winner
        amounts = calculate_invoice(auction.current_price, settings.BUYERS_PREMIUM_PERCENT, lot.vat_rate)
        issued_at = timezone.now()
        try:
            with transaction.atomic():
                return Invoice.objects.create(
                    number=next_invoice_number(issued_at.year),
                    auction=auction,
                    buyer=buyer,
                    seller=lot.seller,
                    issued_at=issued_at,
                    due_date=Invoice.default_due_date(issued_at),
                    buyer_name=buyer.full_name,
                    buyer_email=buyer.email,
                    seller_company=lot.seller.vendor_name,
                    lot_number=lot.lot_number,
                    lot_title=lot.title,
                    hammer_price=amounts.hammer_price,
                    premium_percent=amounts.premium_percent,
                    premium_amount=amounts.premium_amount,
                    vat_rate=amounts.vat_rate,
                    vat_amount=amounts.vat_amount,
                    total=amounts.total,
                )
        except IntegrityError:  # lost a race despite the lock: the other invoice wins
            return Invoice.objects.get(auction=auction)


def render_pdf(invoice: Invoice) -> bytes:
    from weasyprint import HTML

    html = render_to_string(
        "invoices/invoice.html",
        {
            "invoice": invoice,
            "net": invoice.hammer_price + invoice.premium_amount,
            "company": {
                "name": settings.COMPANY_NAME,
                "address": settings.COMPANY_ADDRESS,
                "vat_number": settings.COMPANY_VAT_NUMBER,
                "email": settings.COMPANY_EMAIL,
            },
            "payment_terms": settings.PAYMENT_TERMS_TEXT,
        },
    )
    # base_url lets the template load its local @font-face files.
    return HTML(string=html, base_url=str(Path(settings.BASE_DIR) / "templates" / "invoices") + "/").write_pdf()


def store_pdf(invoice: Invoice) -> Invoice:
    """Render from the invoice's snapshot fields and (re)write the stored file."""
    pdf = render_pdf(invoice)
    if invoice.pdf_file:
        invoice.pdf_file.delete(save=False)
    invoice.pdf_file.save(f"{invoice.number}.pdf", ContentFile(pdf), save=False)
    invoice.generated_at = timezone.now()
    invoice.save(update_fields=["pdf_file", "generated_at"])
    return invoice


def generate_invoice(auction_id: int) -> Invoice | None:
    """Idempotent: no new invoice if one exists, and a finished PDF is never redone.
    If an earlier attempt created the row but failed to render, this completes it."""
    invoice = create_invoice(auction_id)
    if invoice is None or invoice.pdf_ready:
        return invoice
    return store_pdf(invoice)
