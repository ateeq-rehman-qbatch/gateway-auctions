import json

from django.db import transaction
from django.db.models import Max
from rest_framework import serializers

from apps.accounts.models import User

from .models import Lot, LotImage
from .services import get_auction, get_auction_status, is_locked

MIN_IMAGES, MAX_IMAGES = 2, 3
MAX_IMAGE_BYTES = 5 * 1024 * 1024
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


def validate_image(f):
    if f.size > MAX_IMAGE_BYTES:
        raise serializers.ValidationError(f"{f.name}: image is larger than 5 MB.")
    fmt = getattr(getattr(f, "image", None), "format", None)
    if fmt not in ALLOWED_FORMATS:
        raise serializers.ValidationError(f"{f.name}: only JPEG, PNG or WebP images are allowed.")
    return f


class LotImageSerializer(serializers.ModelSerializer):
    original = serializers.ImageField(source="image", read_only=True)

    class Meta:
        model = LotImage
        fields = ["id", "position", "original", "web", "thumb"]


class LotSerializer(serializers.ModelSerializer):
    # Write-only inputs
    images = serializers.ListField(
        child=serializers.ImageField(validators=[validate_image]),
        write_only=True,
        required=False,
        allow_empty=True,
    )
    remove_image_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )
    # Final order on update: JSON list of existing image ids, null = next new upload.
    image_layout = serializers.CharField(write_only=True, required=False, allow_blank=True)

    vendor_name = serializers.CharField(source="seller.vendor_name", read_only=True)
    auction_status = serializers.SerializerMethodField()
    auction_id = serializers.SerializerMethodField()
    auction_outcome = serializers.SerializerMethodField()
    vat_rate = serializers.ChoiceField(choices=Lot._meta.get_field("vat_rate").choices, required=False)

    class Meta:
        model = Lot
        fields = [
            "id", "lot_number", "seller", "vendor_name", "title", "description", "category",
            "condition", "part_number", "vat_rate", "auction_status", "auction_id", "auction_outcome", "created_at", "updated_at",
            "images", "remove_image_ids", "image_layout",
        ]
        read_only_fields = ["id", "lot_number", "seller", "created_at", "updated_at"]

    def get_auction_status(self, obj):
        return get_auction_status(obj)

    def get_auction_id(self, obj):
        a = get_auction(obj)
        return a.pk if a else None

    def get_auction_outcome(self, obj):
        a = get_auction(obj)
        return a.outcome if a else None

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["images"] = LotImageSerializer(
            instance.images.all(), many=True, context=self.context
        ).data
        return data

    # ---- validation ----
    def _parse_layout(self, raw, existing_ids, new_count):
        try:
            layout = json.loads(raw)
            assert isinstance(layout, list)
        except Exception:
            raise serializers.ValidationError({"image_layout": "Must be a JSON list."})
        ids = [x for x in layout if x is not None]
        if len(set(ids)) != len(ids) or not set(ids) <= existing_ids:
            raise serializers.ValidationError({"image_layout": "Unknown or duplicate image id."})
        if layout.count(None) != new_count:
            raise serializers.ValidationError(
                {"image_layout": "Layout must reference each uploaded file exactly once."}
            )
        return layout

    def validate(self, attrs):
        new_files = attrs.get("images", [])
        if self.instance is None:
            if not MIN_IMAGES <= len(new_files) <= MAX_IMAGES:
                raise serializers.ValidationError(
                    {"images": f"Upload {MIN_IMAGES} to {MAX_IMAGES} photos (got {len(new_files)})."}
                )
            return attrs

        lot = self.instance
        if is_locked(lot):
            touched_images = new_files or attrs.get("remove_image_ids") or attrs.get("image_layout")
            changed = [k for k, v in attrs.items()
                       if k not in {"images", "remove_image_ids", "image_layout", "description"}
                       and v != getattr(lot, k)]
            if touched_images or changed:
                raise serializers.ValidationError(
                    {"detail": f"This lot's auction is {get_auction_status(lot)}; only the description can be edited."}
                )
            return attrs

        existing_ids = set(lot.images.values_list("id", flat=True))
        if attrs.get("image_layout"):
            layout = self._parse_layout(attrs["image_layout"], existing_ids, len(new_files))
            final = len(layout)
            attrs["_layout"] = layout
        else:
            remove = set(attrs.get("remove_image_ids", []))
            if not remove <= existing_ids:
                raise serializers.ValidationError({"remove_image_ids": "Unknown image id."})
            final = len(existing_ids - remove) + len(new_files)
        touched = "images" in attrs or "remove_image_ids" in attrs or "image_layout" in attrs
        if touched and not MIN_IMAGES <= final <= MAX_IMAGES:
            raise serializers.ValidationError(
                {"images": f"A lot needs {MIN_IMAGES} to {MAX_IMAGES} photos (this change leaves {final})."}
            )
        return attrs

    # ---- writes ----
    @transaction.atomic
    def create(self, validated_data):
        files = validated_data.pop("images")
        validated_data.pop("remove_image_ids", None)
        validated_data.pop("image_layout", None)
        seller = validated_data["seller"]
        # Serialise per-seller numbering.
        User.objects.select_for_update().get(pk=seller.pk)
        last = Lot.objects.filter(seller=seller).aggregate(m=Max("lot_number"))["m"] or 0
        lot = Lot.objects.create(lot_number=last + 1, **validated_data)
        for pos, f in enumerate(files):
            LotImage.objects.create(lot=lot, image=f, position=pos)
        return lot

    @transaction.atomic
    def update(self, instance, validated_data):
        files = list(validated_data.pop("images", []))
        remove = set(validated_data.pop("remove_image_ids", []))
        validated_data.pop("image_layout", None)
        layout = validated_data.pop("_layout", None)

        for k, v in validated_data.items():
            setattr(instance, k, v)
        instance.save()

        if files or remove or layout is not None:
            existing = {i.id: i for i in instance.images.all()}
            if layout is None:
                layout = [i for i in existing if i not in remove] + [None] * len(files)
            keep = {i for i in layout if i is not None}
            for img_id, img in existing.items():
                if img_id not in keep:
                    img.delete()
            uploads = iter(files)
            for pos, entry in enumerate(layout):
                if entry is None:
                    LotImage.objects.create(lot=instance, image=next(uploads), position=pos)
                elif existing[entry].position != pos:
                    LotImage.objects.filter(pk=entry).update(position=pos)
        return instance
