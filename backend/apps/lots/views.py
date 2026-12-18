import django_filters
from django.db.models import Q
from rest_framework import filters, status, viewsets
from rest_framework.exceptions import NotAuthenticated
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.permissions import IsOwnerOrReadOnly, IsSeller

from .models import Category, Condition, Lot
from .serializers import LotSerializer
from .services import auction_model, get_auction_status, is_locked, public_q


class LotFilter(django_filters.FilterSet):
    category = django_filters.ChoiceFilter(choices=Category.choices)
    condition = django_filters.ChoiceFilter(choices=Condition.choices)

    class Meta:
        model = Lot
        fields = ["category", "condition"]


class LotViewSet(viewsets.ModelViewSet):
    serializer_class = LotSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filterset_class = LotFilter
    filter_backends = [
        django_filters.rest_framework.DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    search_fields = ["title", "part_number"]
    ordering_fields = ["created_at", "lot_number"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    owner_field = "seller"

    def get_permissions(self):
        if self.action == "create":
            return [IsSeller()]
        if self.action in ("update", "partial_update", "destroy"):
            return [IsSeller(), IsOwnerOrReadOnly()]
        return [AllowAny()]

    def get_queryset(self):
        qs = Lot.objects.select_related("seller").prefetch_related("images")
        if auction_model() is not None:
            qs = qs.select_related("auction")
        user = self.request.user
        if self.action == "list":
            if self.request.query_params.get("mine") in ("true", "1"):
                if not user.is_authenticated:
                    raise NotAuthenticated()
                return qs.filter(seller=user)
            return qs.filter(public_q())
        # detail/update/delete: public lots, plus the owner's own (e.g. draft) lots
        visible = public_q()
        if user.is_authenticated:
            visible |= Q(seller=user)
        return qs.filter(visible)

    def perform_create(self, serializer):
        serializer.save(seller=self.request.user)

    def destroy(self, request, *args, **kwargs):
        lot = self.get_object()
        if is_locked(lot):
            return Response(
                {"detail": f"A lot whose auction is {get_auction_status(lot)} cannot be deleted."},
                status=status.HTTP_409_CONFLICT,
            )
        lot.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
