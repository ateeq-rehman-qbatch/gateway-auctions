from django.contrib import admin
from django.http import FileResponse, Http404
from django.urls import path, reverse
from django.utils.html import format_html

from .models import Invoice, InvoiceCounter


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("number", "buyer_name", "seller_company", "lot_title", "total", "issued_at", "pdf_link")
    search_fields = ("number", "buyer_name", "buyer_email", "seller_company", "lot_title")
    date_hierarchy = "issued_at"
    exclude = ("pdf_file",)  # shown via pdf_link: the file has no public URL
    readonly_fields = [f.name for f in Invoice._meta.fields if f.name != "pdf_file"] + ["pdf_link"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @admin.display(description="PDF")
    def pdf_link(self, obj):
        if not obj.pk or not obj.pdf_file:
            return "—"
        return format_html('<a href="{}">{}.pdf</a>', reverse("admin:invoices_invoice_pdf", args=[obj.pk]), obj.number)

    def get_urls(self):
        return [
            path("<int:pk>/pdf/", self.admin_site.admin_view(self.pdf_view), name="invoices_invoice_pdf"),
            *super().get_urls(),
        ]

    def pdf_view(self, request, pk):
        invoice = self.get_queryset(request).filter(pk=pk).first()
        if not invoice or not invoice.pdf_file:
            raise Http404("No PDF")
        return FileResponse(invoice.pdf_file.open("rb"), as_attachment=True, filename=f"{invoice.number}.pdf")


@admin.register(InvoiceCounter)
class InvoiceCounterAdmin(admin.ModelAdmin):
    list_display = ("year", "last_number")
    readonly_fields = ("year", "last_number")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
