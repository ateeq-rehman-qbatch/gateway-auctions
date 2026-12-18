import os
from io import BytesIO

from django.conf import settings
from django.core.files.base import ContentFile
from django.db import models
from PIL import Image, ImageOps

WEB_WIDTH = 800
THUMB_WIDTH = 300


class Category(models.TextChoices):
    ENGINE = "engine", "Engine"
    BODY = "body", "Body"
    ELECTRICAL = "electrical", "Electrical"
    WHEELS_TYRES = "wheels_tyres", "Wheels & tyres"
    INTERIOR = "interior", "Interior"
    TOOLS = "tools", "Tools"
    OTHER = "other", "Other"


class Condition(models.TextChoices):
    NEW = "new", "New"
    USED = "used", "Used"
    REFURBISHED = "refurbished", "Refurbished"


class VatRate(models.IntegerChoices):
    ZERO = 0, "0%"
    FIVE = 5, "5%"
    TWENTY = 20, "20%"


class Lot(models.Model):
    seller = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="lots"
    )
    lot_number = models.PositiveIntegerField(editable=False)
    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.OTHER)
    condition = models.CharField(max_length=20, choices=Condition.choices, default=Condition.USED)
    part_number = models.CharField(max_length=100, blank=True)
    vat_rate = models.PositiveSmallIntegerField(choices=VatRate.choices, default=VatRate.TWENTY)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["seller", "lot_number"], name="unique_lot_number_per_seller")
        ]

    def __str__(self):
        return f"Lot {self.lot_number}: {self.title}"


def _derive(img: Image.Image, width: int) -> ContentFile:
    img = img.copy()
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA" if "transparency" in img.info else "RGB")
    buf = BytesIO()
    img.save(buf, format="WEBP", quality=82)
    return ContentFile(buf.getvalue())


class LotImage(models.Model):
    lot = models.ForeignKey(Lot, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="lots/%Y/%m/")
    web = models.ImageField(upload_to="lots/%Y/%m/web/", blank=True, editable=False)
    thumb = models.ImageField(upload_to="lots/%Y/%m/thumb/", blank=True, editable=False)
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["position", "id"]

    def __str__(self):
        return f"Image {self.position} of lot {self.lot_id}"

    def save(self, *args, **kwargs):
        # New upload -> keep the original and build the 800px web + 300px thumbnail.
        if self.image and not self.image._committed:
            self.image.file.seek(0)
            with Image.open(self.image.file) as src:
                img = ImageOps.exif_transpose(src)
                img.load()
            stem = os.path.splitext(os.path.basename(self.image.name))[0]
            self.web.save(f"{stem}.webp", _derive(img, WEB_WIDTH), save=False)
            self.thumb.save(f"{stem}.webp", _derive(img, THUMB_WIDTH), save=False)
            self.image.file.seek(0)
        super().save(*args, **kwargs)
