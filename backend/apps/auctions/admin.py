from django.contrib import admin

from .models import Auction, Bid


@admin.register(Auction)
class AuctionAdmin(admin.ModelAdmin):
    list_display = ["id", "lot", "status", "outcome", "current_price", "bid_count", "start_time", "end_time"]
    list_filter = ["status", "outcome"]
    search_fields = ["lot__title", "lot__seller__email"]
    raw_id_fields = ["lot", "current_bidder", "winner"]


@admin.register(Bid)
class BidAdmin(admin.ModelAdmin):
    """Bids are immutable: view only."""

    list_display = ["id", "auction", "bidder", "amount", "created_at"]
    list_filter = ["auction"]
    readonly_fields = ["auction", "bidder", "amount", "created_at"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
