import django_filters
from django.db import transaction
from django.db.models import Case, Count, DecimalField, IntegerField, Max, Q, Value, When
from django.db.models.functions import Coalesce, Extract
from django.shortcuts import get_object_or_404
from rest_framework import filters, generics, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsSeller
from apps.accounts.throttles import BidThrottle
from apps.lots.models import Category, Lot

from . import services
from .models import Auction, Bid, Status
from .serializers import (
    AuctionDetailSerializer,
    AuctionListSerializer,
    AuctionOwnerSerializer,
    AuctionWriteSerializer,
    BidSerializer,
    MyBidSerializer,
    PlaceBidSerializer,
)

PUBLIC_STATUSES = [Status.SCHEDULED, Status.LIVE, Status.ENDED]


def run(fn, *args):
    try:
        return fn(*args)
    except services.AuctionError as exc:
        raise ValidationError({"detail": str(exc)})


class AuctionFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=[(s, s) for s in PUBLIC_STATUSES])
    category = django_filters.ChoiceFilter(field_name="lot__category", choices=Category.choices)

    class Meta:
        model = Auction
        fields = ["status", "category"]


class CreateForLotView(APIView):
    """POST /api/auctions/lots/{lot_id}/auction/ - create (and optionally publish) in one call."""

    permission_classes = [IsSeller]

    def post(self, request, lot_id):
        lot = get_object_or_404(Lot.objects.select_related("seller"), pk=lot_id)
        if lot.seller_id != request.user.id:
            raise PermissionDenied("You can only create auctions for your own lots.")
        if Auction.objects.filter(lot=lot).exists():
            raise ValidationError({"detail": "This lot already has an auction."})
        ser = AuctionWriteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        publish = ser.validated_data.pop("publish", False)
        with transaction.atomic():
            auction = Auction.objects.create(lot=lot, **ser.validated_data)
            if publish:
                auction = run(services.publish_auction, auction)
        return Response(
            AuctionOwnerSerializer(auction, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class AuctionViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    filterset_class = AuctionFilter
    filter_backends = [
        django_filters.rest_framework.DjangoFilterBackend,
        filters.SearchFilter,
    ]
    search_fields = ["lot__title", "lot__part_number"]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        if self.action == "bids":
            # POST: any logged-in user; the service returns coded errors (buyers_only, seller_cannot_bid)
            return [AllowAny()] if self.request.method == "GET" else [IsAuthenticated()]
        return [IsSeller()]

    def get_serializer_class(self):
        return AuctionListSerializer if self.action == "list" else AuctionDetailSerializer

    def _base(self):
        return Auction.objects.select_related("lot", "lot__seller").prefetch_related("lot__images")

    def get_queryset(self):
        qs = self._base()
        if self.action == "list":
            return self._order(qs.filter(status__in=PUBLIC_STATUSES))
        if self.action in ("retrieve", "bids"):
            visible = Q(status__in=PUBLIC_STATUSES)
            user = self.request.user
            if user.is_authenticated:
                visible |= Q(lot__seller=user)
            return qs.filter(visible)
        return qs.filter(lot__seller=self.request.user)  # owner-only actions

    def _order(self, qs):
        price = Coalesce("current_price", "starting_price", output_field=DecimalField())
        qs = qs.annotate(
            effective_price=price,
            rank=Case(
                When(status=Status.LIVE, then=Value(0)),
                When(status=Status.SCHEDULED, then=Value(1)),
                default=Value(2),
                output_field=IntegerField(),
            ),
        )
        match self.request.query_params.get("ordering"):
            case "newest":
                return qs.order_by("-created_at", "-id")
            case "price_asc":
                return qs.order_by("effective_price", "id")
            case "price_desc":
                return qs.order_by("-effective_price", "id")
            case _:  # ending_soon: live first (soonest end), then scheduled, then recently ended
                epoch = Extract("end_time", "epoch")
                return qs.annotate(
                    end_sort=Case(
                        When(status=Status.ENDED, then=-epoch),
                        default=epoch,
                        output_field=DecimalField(),
                    )
                ).order_by("rank", "end_sort", "id")

    def retrieve(self, request, *args, **kwargs):
        auction = self.get_object()
        owner = request.user.is_authenticated and auction.lot.seller_id == request.user.id
        cls = AuctionOwnerSerializer if owner else AuctionDetailSerializer
        return Response(cls(auction, context=self.get_serializer_context()).data)

    def partial_update(self, request, *args, **kwargs):
        auction = self.get_object()
        if auction.status != Status.DRAFT:
            raise ValidationError({"detail": "Only a draft auction can be edited."})
        ser = AuctionWriteSerializer(auction, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        publish = ser.validated_data.pop("publish", False)
        for k, v in ser.validated_data.items():
            setattr(auction, k, v)
        auction.save()
        if publish:
            auction = run(services.publish_auction, auction)
        return Response(AuctionOwnerSerializer(auction, context=self.get_serializer_context()).data)

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        auction = run(services.publish_auction, self.get_object())
        return Response(AuctionOwnerSerializer(auction, context=self.get_serializer_context()).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        auction = run(services.cancel_auction, self.get_object())
        return Response(AuctionOwnerSerializer(auction, context=self.get_serializer_context()).data)

    @action(detail=True, methods=["get", "post"], url_path="bids", throttle_classes=[BidThrottle])
    def bids(self, request, pk=None):
        auction = self.get_object()
        if request.method == "GET":
            qs = Bid.objects.filter(auction=auction).select_related("bidder")
            page = self.paginate_queryset(qs)
            return self.get_paginated_response(
                BidSerializer(page, many=True, context={"request": request}).data
            )

        ser = PlaceBidSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            bid, a = services.place_bid(auction.pk, request.user, ser.validated_data["amount"])
        except services.BidError as exc:
            code = status.HTTP_404_NOT_FOUND if exc.code == "not_found" else status.HTTP_400_BAD_REQUEST
            if exc.code in ("seller_cannot_bid", "buyers_only"):
                code = status.HTTP_403_FORBIDDEN
            return Response({"code": exc.code, "detail": exc.message}, status=code)
        snap = services.snapshot(a, request.user.id, request.user.is_staff)
        return Response(
            {"bid": services.bid_dict(bid, request.user.id, request.user.is_staff), "auction": {"id": a.pk, **snap}},
            status=status.HTTP_201_CREATED,
        )


class MyBidsView(generics.ListAPIView):
    """GET /api/me/bids/ - the buyer's bids grouped by auction."""

    permission_classes = [IsAuthenticated]
    serializer_class = MyBidSerializer

    def get_queryset(self):
        mine = Q(bids__bidder=self.request.user)
        return (
            Auction.objects.select_related("lot", "lot__seller")
            .prefetch_related("lot__images")
            .annotate(
                my_highest_bid=Max("bids__amount", filter=mine),
                my_bid_count=Count("bids", filter=mine),
                last_bid_at=Max("bids__created_at", filter=mine),
            )
            .filter(my_bid_count__gt=0)
            .order_by("-last_bid_at")
        )


class SellerSummaryView(APIView):
    """GET /api/sellers/me/summary/ - dashboard tiles plus one row per lot (newest 100)."""

    permission_classes = [IsSeller]
    ROW_LIMIT = 100

    def get(self, request):
        lots = Lot.objects.filter(seller=request.user).select_related("auction").prefetch_related("images")
        counts = {"draft": 0, "scheduled": 0, "live": 0, "sold": 0}
        for status_, outcome in lots.values_list("auction__status", "auction__outcome"):
            if status_ in (None, Status.DRAFT):
                counts["draft"] += 1  # lots with no auction yet count as drafts
            elif status_ in (Status.SCHEDULED, Status.LIVE):
                counts[status_] += 1
            elif status_ == Status.ENDED and outcome == "sold":
                counts["sold"] += 1

        rows = []
        for lot in lots[: self.ROW_LIMIT]:
            a = getattr(lot, "auction", None)
            cover = next(iter(lot.images.all()), None)
            rows.append(
                {
                    "lot_id": lot.id,
                    "lot_number": lot.lot_number,
                    "title": lot.title,
                    "cover_thumb": request.build_absolute_uri(cover.thumb.url) if cover and cover.thumb else None,
                    "auction_id": a.id if a else None,
                    "status": a.status if a else None,
                    "outcome": a.outcome if a else None,
                    "starting_price": str(a.starting_price) if a else None,
                    "current_price": str(a.current_price) if a and a.current_price is not None else None,
                    "bid_count": a.bid_count if a else 0,
                    "end_time": a.end_time.isoformat() if a else None,
                    "time_remaining": a.time_remaining if a else None,
                }
            )
        return Response({"counts": counts, "lots": rows})
