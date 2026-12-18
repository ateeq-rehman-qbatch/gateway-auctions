"""Auction business logic. Views stay thin; Celery tasks call into here."""
from __future__ import annotations

import logging

from datetime import timedelta
from decimal import Decimal

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .models import Auction, Bid, Outcome, Status

log = logging.getLogger(__name__)

SNIPE_WINDOW = timedelta(minutes=2)
SNIPE_EXTENSION = timedelta(minutes=2)


class AuctionError(Exception):
    """A business-rule violation; surfaced to the API as a 400."""


# ---- scheduling (imported lazily so services stay importable without a broker) ----
def schedule_start(auction: Auction) -> None:
    from .tasks import start_auction

    start_auction.apply_async(args=[auction.pk], eta=auction.start_time)


def enqueue_invoice(auction_id: int) -> None:
    """Queue invoice generation. A dead broker must not undo a committed close:
    the invoices.sweep beat task picks up anything missed."""
    try:
        from apps.invoices.tasks import generate_invoice

        generate_invoice.delay(auction_id)
    except Exception:  # noqa: BLE001
        log.exception("Could not enqueue invoice for auction %s", auction_id)


def schedule_close(auction: Auction) -> None:
    from .tasks import close_auction

    close_auction.apply_async(args=[auction.pk], eta=auction.end_time)


# ---- publish / cancel ----
def publish_auction(auction: Auction, now=None) -> Auction:
    """draft -> scheduled (or live if the start time has arrived)."""
    now = now or timezone.now()
    with transaction.atomic():
        a = Auction.objects.select_for_update().select_related("lot").get(pk=auction.pk)
        if a.status != Status.DRAFT:
            raise AuctionError(f"Only a draft auction can be published (this one is {a.status}).")
        if a.lot.images.count() < 2:
            raise AuctionError("The lot needs at least 2 photos before its auction can be published.")
        if a.end_time <= now:
            raise AuctionError("The end time has already passed.")
        if a.start_time <= now:
            a.status = Status.LIVE
        else:
            a.status = Status.SCHEDULED
        a.save(update_fields=["status", "updated_at"])
        if a.status == Status.SCHEDULED:
            transaction.on_commit(lambda: schedule_start(a))
        transaction.on_commit(lambda: schedule_close(a))
    return a


def cancel_auction(auction: Auction) -> Auction:
    with transaction.atomic():
        a = Auction.objects.select_for_update().get(pk=auction.pk)
        if a.bid_count > 0:
            raise AuctionError("An auction that has received bids cannot be cancelled.")
        if a.status not in (Status.DRAFT, Status.SCHEDULED, Status.LIVE):
            raise AuctionError(f"A {a.status} auction cannot be cancelled.")
        a.status = Status.CANCELLED
        a.save(update_fields=["status", "updated_at"])
    return a


# ---- lifecycle (called by Celery; all idempotent) ----
def start_auction(auction_id: int, now=None) -> bool:
    now = now or timezone.now()
    with transaction.atomic():
        a = Auction.objects.select_for_update().filter(pk=auction_id).first()
        if not a or a.status != Status.SCHEDULED or a.start_time > now:
            return False
        a.status = Status.LIVE
        a.save(update_fields=["status", "updated_at"])
        transaction.on_commit(lambda: broadcast(a.pk, "auction_started", started_payload(a)))
    log.info("Auction %s is now live", auction_id)
    return True


def close_auction(auction_id: int, now=None) -> str:
    """Returns 'closed', 'rescheduled' or 'noop'. Safe to call any number of times."""
    now = now or timezone.now()
    with transaction.atomic():
        a = Auction.objects.select_for_update().filter(pk=auction_id).first()
        if not a or a.status != Status.LIVE:
            return "noop"
        if a.end_time > now:
            # Anti-sniping moved the end later: try again at the new end time.
            transaction.on_commit(lambda: schedule_close(a))
            return "rescheduled"
        sold = a.bid_count > 0 and a.current_bidder_id is not None and a.reserve_met
        a.status = Status.ENDED
        a.outcome = Outcome.SOLD if sold else Outcome.UNSOLD
        a.winner_id = a.current_bidder_id if sold else None
        a.save(update_fields=["status", "outcome", "winner", "updated_at"])
        transaction.on_commit(lambda: broadcast(a.pk, "auction_ended", ended_payload(a)))
        if sold:
            transaction.on_commit(lambda: enqueue_invoice(a.pk))
    log.info("Auction %s ended: %s", auction_id, a.outcome)
    return "closed"


def sweep(now=None) -> dict:
    """Safety net: start anything due, close anything overdue."""
    now = now or timezone.now()
    started = closed = 0
    for pk in Auction.objects.filter(status=Status.SCHEDULED, start_time__lte=now).values_list("pk", flat=True):
        started += start_auction(pk, now)
    for pk in Auction.objects.filter(status=Status.LIVE, end_time__lte=now).values_list("pk", flat=True):
        closed += close_auction(pk, now) == "closed"
    return {"started": started, "closed": closed}


# ---- presentation helpers ----
def mask_name(full_name: str) -> str:
    """'John Smith' -> 'J*** S.'; 'Madonna' -> 'M***'."""
    parts = [p for p in (full_name or "").split() if p]
    if not parts:
        return "Anonymous"
    out = parts[0][0].upper() + "***"
    if len(parts) > 1:
        out += f" {parts[-1][0].upper()}."
    return out


def _iso(dt):
    return dt.isoformat() if dt else None


def _money(d):
    return None if d is None else str(d)


def bidder_label(bidder, viewer_id: int | None = None, viewer_is_staff: bool = False) -> str:
    """Full name only for the bidder themself and staff; everyone else sees 'J*** S.'."""
    if viewer_is_staff or (viewer_id is not None and bidder.id == viewer_id):
        return bidder.full_name or "Anonymous"
    return mask_name(bidder.full_name)


def bid_dict(b: Bid, viewer_id: int | None = None, viewer_is_staff: bool = False) -> dict:
    return {
        "id": b.id,
        "amount": str(b.amount),
        "bidder": bidder_label(b.bidder, viewer_id, viewer_is_staff),
        "created_at": _iso(b.created_at),
    }


def recent_bids(auction: Auction, limit: int = 20, viewer_id: int | None = None, viewer_is_staff: bool = False) -> list[dict]:
    """Last bids, newest first. Names are masked unless the viewer is that bidder or staff."""
    qs = Bid.objects.filter(auction=auction).select_related("bidder")[:limit]
    return [bid_dict(b, viewer_id, viewer_is_staff) for b in qs]


# ---- real-time ----
def group_name(auction_id: int) -> str:
    return f"auction_{auction_id}"


def broadcast(auction_id: int, event: str, data: dict) -> None:
    """Push an event to everyone watching the auction. Never fails the caller."""
    try:
        async_to_sync(get_channel_layer().group_send)(
            group_name(auction_id), {"type": "auction.event", "event": event, "data": data}
        )
    except Exception:  # noqa: BLE001 - a dead Redis must not undo a committed bid
        log.exception("Broadcast %s for auction %s failed", event, auction_id)


def state_dict(a: Auction) -> dict:
    return {
        "status": a.status,
        "outcome": a.outcome,
        "current_price": _money(a.current_price),
        "min_next_bid": str(a.min_next_bid),
        "bid_count": a.bid_count,
        "end_time": _iso(a.end_time),
        "reserve_met": a.reserve_met,
        "extended_count": a.extended_count,
    }


def started_payload(a: Auction) -> dict:
    return state_dict(a)


def ended_payload(a: Auction) -> dict:
    winner = mask_name(a.winner.full_name) if a.winner_id else None
    return {
        **state_dict(a),
        "final_price": _money(a.current_price) if a.outcome == Outcome.SOLD else None,
        "winner": winner,
        # private: the consumer un-masks these for the winner and staff, then strips them
        "_winner_id": a.winner_id,
        "_winner_name": a.winner.full_name if a.winner_id else None,
    }


def snapshot(a: Auction, user_id: int | None = None, is_staff: bool = False) -> dict:
    return {
        **state_dict(a),
        "bid_increment": str(a.bid_increment),
        "bids": recent_bids(a, 10, user_id, is_staff),
        "you_are_highest": bool(user_id and a.current_bidder_id == user_id and a.status == Status.LIVE),
        "server_time": _iso(timezone.now()),
    }


# ---- bidding ----
class BidError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def place_bid(auction_id: int, user, amount: Decimal, now=None) -> tuple[Bid, Auction]:
    now = now or timezone.now()
    amount = Decimal(amount).quantize(Decimal("0.01"))
    with transaction.atomic():
        # Row lock: concurrent bids on one auction are processed strictly one at a time.
        a = (
            Auction.objects.select_for_update(of=("self",))
            .select_related("lot")
            .filter(pk=auction_id)
            .first()
        )
        if a is None:
            raise BidError("not_found", "Auction not found.")
        if a.status != Status.LIVE:
            raise BidError("auction_not_live", "This auction is not live.")
        if now >= a.end_time:
            raise BidError("auction_ended", "This auction has ended.")
        if a.lot.seller_id == user.id:
            raise BidError("seller_cannot_bid", "You cannot bid on your own lot.")
        if getattr(user, "role", None) != "buyer":
            raise BidError("buyers_only", "Only buyer accounts can place bids.")
        minimum = a.min_next_bid
        if amount < minimum:
            raise BidError("bid_too_low", f"Your bid must be at least £{minimum}.")
        if a.current_bidder_id == user.id:
            raise BidError("already_highest", "You are already the highest bidder.")

        bid = Bid.objects.create(auction=a, bidder=user, amount=amount)
        a.current_price = amount
        a.current_bidder = user
        a.bid_count += 1
        extended = False
        if a.end_time - now <= SNIPE_WINDOW:  # anti-sniping
            a.end_time = a.end_time + SNIPE_EXTENSION
            a.extended_count += 1
            extended = True
        a.save(update_fields=["current_price", "current_bidder", "bid_count", "end_time", "extended_count", "updated_at"])

        def after_commit():
            if extended:
                schedule_close(a)
            broadcast(
                a.pk,
                "bid_placed",
                {
                    **state_dict(a),
                    "bid": bid_dict(bid),
                    "amount": str(bid.amount),
                    "bidder": mask_name(user.full_name),
                    "extended": extended,
                    "_bidder_id": user.id,  # private: used (then stripped) per-connection by the consumer
                    "_bidder_name": user.full_name,
                },
            )

        transaction.on_commit(after_commit)
    return bid, a


def min_duration_minutes() -> int:
    return int(getattr(settings, "AUCTION_MIN_DURATION_MINUTES", 10))
