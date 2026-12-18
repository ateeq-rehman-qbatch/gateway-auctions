from rest_framework import serializers

from .models import Invoice


class InvoiceSerializer(serializers.ModelSerializer):
    auction_id = serializers.IntegerField(read_only=True)
    net_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    pdf_ready = serializers.BooleanField(read_only=True)
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = Invoice
        fields = [
            "id", "number", "auction_id", "issued_at", "due_date",
            "buyer_name", "buyer_email", "seller_company", "lot_number", "lot_title",
            "hammer_price", "premium_percent", "premium_amount", "net_amount",
            "vat_rate", "vat_amount", "total", "pdf_ready", "generated_at", "download_url",
        ]
        read_only_fields = fields

    def get_download_url(self, obj):
        return f"/api/invoices/{obj.pk}/download/" if obj.pdf_ready else None
