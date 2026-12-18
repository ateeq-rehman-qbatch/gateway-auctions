from datetime import timedelta
from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from apps.lots.serializers import LotSerializer

from . import services
from .models import Auction, Status

PAST_TOLERANCE = timedelta(minutes=5)
MONEY = {"max_digits": 12, "decimal_places": 2}


class AuctionWriteSerializer(serializers.ModelSerializer):
    starting_price = serializers.DecimalField(min_value=Decimal("0.01"), **MONEY)
    bid_increment = serializers.DecimalField(min_value=Decimal("0.01"), required=False, **MONEY)
    reserve_price = serializers.DecimalField(
        min_value=Decimal("0.01"), required=False, allow_null=True, **MONEY
    )
    start_time = serializers.DateTimeField(required=False)
    end_time = serializers.DateTimeField()
    publish = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = Auction
        fields = ["starting_price", "bid_increment", "reserve_price", "start_time", "end_time", "publish"]

    def validate(self, attrs):
        inst = self.instance
        now = timezone.now()

        def val(name, default=None):
            return attrs[name] if name in attrs else getattr(inst, name, default)

        start = val("start_time") or now
        end = val("end_time")
        starting = val("starting_price")
        reserve = val("reserve_price")

        if start < now - PAST_TOLERANCE:
            raise serializers.ValidationError({"start_time": "The start time is in the past."})
        if start < now:
            start = now  # "start now"
        if "start_time" in attrs or inst is None:
            attrs["start_time"] = start
        if end <= now:
            raise serializers.ValidationError({"end_time": "The end time must be in the future."})
        if end <= start:
            raise serializers.ValidationError({"end_time": "The end time must be after the start time."})
        minutes = services.min_duration_minutes()
        if end - start < timedelta(minutes=minutes):
            raise serializers.ValidationError(
                {"end_time": f"An auction must run for at least {minutes} minutes."}
            )
        if reserve is not None and starting is not None and reserve < starting:
            raise serializers.ValidationError(
                {"reserve_price": "The reserve must be at least the starting price."}
            )
        return attrs


class LotSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    lot_number = serializers.IntegerField()
    title = serializers.CharField()
    category = serializers.CharField()
    condition = serializers.CharField()
    vendor_name = serializers.CharField(source="seller.vendor_name")
    cover_thumb = serializers.SerializerMethodField()

    def get_cover_thumb(self, lot):
        first = next(iter(lot.images.all()), None)
        if not first or not first.thumb:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(first.thumb.url) if request else first.thumb.url


class AuctionListSerializer(serializers.ModelSerializer):
    lot = LotSummarySerializer(read_only=True)
    reserve_met = serializers.BooleanField(read_only=True)
    time_remaining = serializers.IntegerField(read_only=True)
    time_until_start = serializers.SerializerMethodField()

    class Meta:
        model = Auction
        fields = [
            "id", "status", "outcome", "lot", "starting_price", "current_price", "bid_count",
            "start_time", "end_time", "time_remaining", "time_until_start", "reserve_met",
        ]

    def get_time_until_start(self, obj):
        if obj.status != Status.SCHEDULED:
            return None
        return max(0, int((obj.start_time - timezone.now()).total_seconds()))


class AuctionDetailSerializer(AuctionListSerializer):
    """Public detail. Never includes reserve_price."""

    lot = serializers.SerializerMethodField()
    seller = serializers.SerializerMethodField()
    bids = serializers.SerializerMethodField()
    min_next_bid = serializers.DecimalField(read_only=True, **MONEY)
    is_winner = serializers.SerializerMethodField()

    class Meta(AuctionListSerializer.Meta):
        fields = AuctionListSerializer.Meta.fields + [
            "bid_increment", "min_next_bid", "extended_count", "seller", "bids", "is_winner",
        ]

    def get_is_winner(self, obj):
        u = getattr(self.context.get("request"), "user", None)
        return bool(u and u.is_authenticated and obj.winner_id == u.id)

    def get_lot(self, obj):
        return LotSerializer(obj.lot, context=self.context).data

    def get_seller(self, obj):
        s = obj.lot.seller
        return {"company_name": s.company_name or s.full_name}

    def get_bids(self, obj):
        u = getattr(self.context.get("request"), "user", None)
        authed = bool(u and u.is_authenticated)
        return services.recent_bids(obj, 20, u.id if authed else None, bool(authed and u.is_staff))


class AuctionOwnerSerializer(AuctionDetailSerializer):
    """For the lot owner: adds the reserve price and the draft/cancel flags."""

    class Meta(AuctionDetailSerializer.Meta):
        fields = AuctionDetailSerializer.Meta.fields + ["reserve_price"]


class BidSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    amount = serializers.DecimalField(**MONEY)
    created_at = serializers.DateTimeField()
    bidder = serializers.SerializerMethodField()

    def get_bidder(self, bid):
        u = getattr(self.context.get("request"), "user", None)
        authed = bool(u and u.is_authenticated)
        return services.bidder_label(bid.bidder, u.id if authed else None, bool(authed and u.is_staff))


class PlaceBidSerializer(serializers.Serializer):
    amount = serializers.DecimalField(min_value=Decimal("0.01"), **MONEY)


class MyBidSerializer(AuctionListSerializer):
    my_highest_bid = serializers.DecimalField(read_only=True, **MONEY)
    my_bid_count = serializers.IntegerField(read_only=True)
    last_bid_at = serializers.DateTimeField(read_only=True)
    state = serializers.SerializerMethodField()

    class Meta(AuctionListSerializer.Meta):
        fields = AuctionListSerializer.Meta.fields + ["my_highest_bid", "my_bid_count", "last_bid_at", "state"]

    def get_state(self, obj):
        uid = self.context["request"].user.id
        if obj.status == Status.ENDED:
            return "won" if obj.winner_id == uid else "lost"
        if obj.status == Status.LIVE:
            return "winning" if obj.current_bidder_id == uid else "outbid"
        return "lost"
