"""Helpers that touch the (later-added) auctions app without hard-importing it.

Assumed contract for apps.auctions.Auction: OneToOneField(Lot, related_name="auction")
with a `status` field (draft/scheduled/live/ended/cancelled).
"""
from django.apps import apps
from django.core.exceptions import ObjectDoesNotExist
from django.db.models import Q

LOCKED_STATUSES = {"live", "ended"}


def auction_model():
    try:
        return apps.get_model("auctions", "Auction")
    except LookupError:
        return None


def get_auction_status(lot):
    try:
        return lot.auction.status
    except (AttributeError, ObjectDoesNotExist):
        return None


def get_auction(lot):
    try:
        return lot.auction
    except (AttributeError, ObjectDoesNotExist):
        return None


def is_locked(lot) -> bool:
    return get_auction_status(lot) in LOCKED_STATUSES


def public_q() -> Q:
    """Lots that have a non-draft auction."""
    if auction_model() is None:
        return Q(pk__in=[])
    return Q(auction__isnull=False) & ~Q(auction__status="draft")
