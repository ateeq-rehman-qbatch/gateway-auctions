import logging

from celery import shared_task

from . import services

log = logging.getLogger(__name__)


@shared_task(name="auctions.start_auction")
def start_auction(auction_id: int) -> bool:
    return services.start_auction(auction_id)


@shared_task(name="auctions.close_auction")
def close_auction(auction_id: int) -> str:
    return services.close_auction(auction_id)


@shared_task(name="auctions.sweep")
def sweep_auctions() -> dict:
    result = services.sweep()
    if result["started"] or result["closed"]:
        log.warning("Sweep caught stuck auctions: %s", result)
    return result
