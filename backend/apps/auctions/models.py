from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone


class Status(models.TextChoices):
    DRAFT = "draft", "Draft"
    SCHEDULED = "scheduled", "Scheduled"
    LIVE = "live", "Live"
    ENDED = "ended", "Ended"
    CANCELLED = "cancelled", "Cancelled"


class Outcome(models.TextChoices):
    SOLD = "sold", "Sold"
    UNSOLD = "unsold", "Unsold"


def money(**kw):
    return models.DecimalField(max_digits=12, decimal_places=2, **kw)


class Auction(models.Model):
    lot = models.OneToOneField("lots.Lot", on_delete=models.CASCADE, related_name="auction")
    starting_price = money()
    bid_increment = money(default=Decimal("5.00"))
    reserve_price = money(null=True, blank=True)
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True)
    outcome = models.CharField(max_length=10, choices=Outcome.choices, null=True, blank=True)

    current_price = money(null=True, blank=True)
    current_bidder = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
        related_name="leading_auctions",
    )
    bid_count = models.PositiveIntegerField(default=0)
    winner = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
        related_name="won_auctions",
    )
    extended_count = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=models.Q(starting_price__gt=0), name="auction_start_price_gt_0"),
            models.CheckConstraint(condition=models.Q(bid_increment__gt=0), name="auction_increment_gt_0"),
            models.CheckConstraint(condition=models.Q(end_time__gt=models.F("start_time")), name="auction_end_after_start"),
        ]
        indexes = [models.Index(fields=["status", "end_time"]), models.Index(fields=["status", "start_time"])]

    def __str__(self):
        return f"Auction for {self.lot} [{self.status}]"

    @property
    def reserve_met(self) -> bool:
        if self.reserve_price is None:
            return True
        return self.current_price is not None and self.current_price >= self.reserve_price

    @property
    def min_next_bid(self) -> Decimal:
        if self.current_price is None:
            return self.starting_price
        return self.current_price + self.bid_increment

    @property
    def time_remaining(self) -> int | None:
        if self.status != Status.LIVE:
            return None
        return max(0, int((self.end_time - timezone.now()).total_seconds()))


class Bid(models.Model):
    """Immutable: created by services.place_bid, never edited or deleted via the API."""

    auction = models.ForeignKey(Auction, on_delete=models.CASCADE, related_name="bids")
    bidder = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="bids")
    amount = money()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [models.CheckConstraint(condition=models.Q(amount__gt=0), name="bid_amount_gt_0")]
        indexes = [models.Index(fields=["auction", "-amount"], name="bid_auction_amount_idx")]

    def __str__(self):
        return f"{self.amount} on auction {self.auction_id}"
