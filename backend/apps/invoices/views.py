import django_filters
from django.db.models import Q
from django.http import FileResponse
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.permissions import BasePermission, IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from . import services
from .models import Invoice
from .serializers import InvoiceSerializer


class IsInvoiceParty(BasePermission):
    """Object-level: the buyer, the seller of the lot, or staff."""

    message = "You do not have access to this invoice."

    def has_object_permission(self, request, view, obj):
        u = request.user
        return bool(u.is_staff or obj.buyer_id == u.id or obj.seller_id == u.id)


class InvoiceFilter(django_filters.FilterSet):
    auction = django_filters.NumberFilter(field_name="auction_id")

    class Meta:
        model = Invoice
        fields = ["auction"]


class InvoiceViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = InvoiceSerializer
    filterset_class = InvoiceFilter
    permission_classes = [IsAuthenticated, IsInvoiceParty]

    def get_queryset(self):
        qs = Invoice.objects.select_related("auction")
        if self.action == "list":
            u = self.request.user
            if not u.is_staff:
                qs = qs.filter(Q(buyer=u) | Q(seller=u))
        # Detail/download/regenerate look the invoice up first, so IsInvoiceParty answers 403.
        return qs

    def get_permissions(self):
        if self.action == "regenerate":
            return [IsAuthenticated(), IsAdminUser()]
        return super().get_permissions()

    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):
        invoice = self.get_object()
        if not invoice.pdf_ready:
            raise NotFound("This invoice's PDF is not ready yet.")
        return FileResponse(
            invoice.pdf_file.open("rb"),
            as_attachment=True,
            filename=f"{invoice.number}.pdf",
            content_type="application/pdf",
        )

    @action(detail=True, methods=["post"])
    def regenerate(self, request, pk=None):
        invoice = self.get_object()
        services.store_pdf(invoice)
        return Response(self.get_serializer(invoice).data)
