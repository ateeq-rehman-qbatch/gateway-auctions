from django.contrib import admin

from .models import Lot, LotImage


class LotImageInline(admin.TabularInline):
    model = LotImage
    extra = 0
    readonly_fields = ["web", "thumb"]


@admin.register(Lot)
class LotAdmin(admin.ModelAdmin):
    list_display = ["lot_number", "title", "seller", "category", "condition", "vat_rate", "created_at"]
    list_filter = ["category", "condition", "vat_rate"]
    search_fields = ["title", "part_number", "seller__email"]
    inlines = [LotImageInline]
