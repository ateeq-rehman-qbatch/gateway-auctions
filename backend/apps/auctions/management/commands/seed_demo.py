"""python manage.py seed_demo - a believable demo marketplace. Safe to run repeatedly."""
import io
from datetime import timedelta
from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from PIL import Image, ImageDraw, ImageFont

from apps.accounts.models import Role, User
from apps.auctions import services
from apps.auctions.models import Auction, Status
from apps.invoices import services as invoice_services
from apps.lots.models import Lot, LotImage

PASSWORD = "demo12345"

SELLERS = [
    ("seller1@example.com", "Sophie Turner", "Northside Auto Parts"),
    ("seller2@example.com", "Marcus Webb", "Kestrel Salvage"),
]
BUYERS = [
    ("buyer1@example.com", "Alice Morgan"),
    ("buyer2@example.com", "Ben Carter"),
    ("buyer3@example.com", "Chloe Evans"),
]

# (seller index, title, category, condition, part number, vat, state, extra)
# state: live(minutes left) | sold | scheduled(starts in hours) | draft | none
LOTS = [
    (0, "Garrett GT2860 turbocharger", "engine", "refurbished", "GT2860-RS", 20, ("live", 5), {"start": "100", "bids": ["100", "110", "125"]}),
    (0, "Bosch 120A alternator", "electrical", "used", "0124525", 20, ("live", 18), {"start": "40", "bids": ["40", "45"]}),
    (0, "Brembo front brake caliper pair", "wheels_tyres", "new", "F50-094", 20, ("live", 35), {"start": "150", "reserve": "260", "bids": ["150", "170"]}),
    (0, "Recaro driver seat (leather)", "interior", "used", "RC-SPA-L", 5, ("sold", 0), {"start": "120", "bids": ["120", "150", "180"]}),
    (0, "OEM bonnet, primed", "body", "used", "BON-5521", 20, ("scheduled", 3), {"start": "90"}),
    (0, "Set of 4 alloy wheels 17in", "wheels_tyres", "used", "ALY-17-5x112", 20, ("draft", 0), {"start": "200"}),
    (1, "Cylinder head, aluminium 2.0L", "engine", "used", "CH-20-AL", 20, ("live", 52), {"start": "220", "bids": ["220", "240", "255", "280"]}),
    (1, "LED headlight assembly, left", "electrical", "new", "HL-LED-L", 20, ("live", 27), {"start": "75"}),
    (1, "Snap-on 3/8in socket set", "tools", "used", "S-3/8-47", 0, ("sold", 0), {"start": "60", "bids": ["60", "70"]}),
    (1, "Rear bumper, unpainted", "body", "new", "BMP-R-9", 20, ("scheduled", 26), {"start": "130"}),
    (1, "Door mirror (electric, heated)", "body", "refurbished", "MIR-EH-R", 20, ("scheduled", 6), {"start": "55"}),
    (1, "Workshop torque wrench 40-200Nm", "tools", "used", "TW-200", 5, ("none", 0), {}),
]

PALETTE = [(37, 99, 235), (190, 24, 93), (5, 150, 105), (217, 119, 6), (124, 58, 237), (8, 145, 178), (220, 38, 38), (71, 85, 105)]


def placeholder(lot_number: int, title: str, shade: int, size=(900, 700)) -> SimpleUploadedFile:
    """A coloured card with the lot number in big type. No downloads."""
    r, g, b = PALETTE[lot_number % len(PALETTE)]
    k = 1 - 0.18 * shade  # a different tone per photo of the same lot
    img = Image.new("RGB", size, (int(r * k), int(g * k), int(b * k)))
    d = ImageDraw.Draw(img)
    d.rectangle([20, 20, size[0] - 20, size[1] - 20], outline=(255, 255, 255), width=4)
    d.text((size[0] / 2, size[1] / 2 - 30), f"LOT {lot_number}", font=ImageFont.load_default(size=150), fill="white", anchor="mm")
    d.text((size[0] / 2, size[1] / 2 + 90), title[:34], font=ImageFont.load_default(size=36), fill="white", anchor="mm")
    d.text((size[0] / 2, size[1] - 60), f"photo {shade + 1}", font=ImageFont.load_default(size=28), fill=(255, 255, 255), anchor="mm")
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=85)
    return SimpleUploadedFile(f"lot{lot_number}-{shade + 1}.jpg", buf.getvalue(), "image/jpeg")


class Command(BaseCommand):
    help = "Create demo users, lots (with generated photos), auctions in mixed states and two paid-up invoices."

    def handle(self, *args, **opts):
        sellers = [self._user(e, n, Role.SELLER, c) for e, n, c in SELLERS]
        buyers = [self._user(e, n, Role.BUYER) for e, n in BUYERS]
        made = 0
        for i, (si, title, cat, cond, part, vat, (state, amount), extra) in enumerate(LOTS, start=1):
            seller = sellers[si]
            lot = Lot.objects.filter(seller=seller, title=title).first()
            if lot is None:
                lot = self._lot(seller, title, cat, cond, part, vat, i)
            if state == "none" or hasattr(lot, "auction"):
                continue
            self._auction(lot, state, amount, extra, buyers)
            made += 1
        self.stdout.write(self.style.SUCCESS(
            f"Demo data ready ({made} new auctions). Logins (password {PASSWORD}): "
            + ", ".join(e for e, *_ in SELLERS + BUYERS)
        ))

    def _user(self, email, name, role, company=""):
        user, created = User.objects.get_or_create(
            email=email, defaults={"full_name": name, "role": role, "company_name": company}
        )
        if created:
            user.set_password(PASSWORD)
            user.save(update_fields=["password"])
        return user

    @transaction.atomic
    def _lot(self, seller, title, cat, cond, part, vat, n):
        number = Lot.objects.filter(seller=seller).count() + 1
        lot = Lot.objects.create(
            seller=seller, lot_number=number, title=title, category=cat, condition=cond, part_number=part, vat_rate=vat,
            description=f"{title}. Part number {part}. Sold as seen, collection or courier by arrangement.",
        )
        for shade in range(2 + (n % 2)):  # 2 or 3 photos
            LotImage.objects.create(lot=lot, image=placeholder(lot.lot_number + 10 * (seller.id % 7), title, shade), position=shade)
        return lot

    def _auction(self, lot, state, amount, extra, buyers):
        now = timezone.now()
        start_price = Decimal(extra["start"])
        base = dict(lot=lot, starting_price=start_price, bid_increment=Decimal("5.00"),
                    reserve_price=Decimal(extra["reserve"]) if "reserve" in extra else None)
        if state == "draft":
            Auction.objects.create(**base, start_time=now + timedelta(days=1), end_time=now + timedelta(days=3), status=Status.DRAFT)
        elif state == "scheduled":
            a = Auction.objects.create(**base, start_time=now + timedelta(hours=amount), end_time=now + timedelta(hours=amount + 48))
            services.publish_auction(a)
        else:
            end = now + (timedelta(minutes=amount) if state == "live" else timedelta(hours=1))
            a = Auction.objects.create(**base, start_time=now - timedelta(days=1), end_time=end)
            services.publish_auction(a)
            for k, bid in enumerate(extra.get("bids", [])):
                services.place_bid(a.pk, buyers[k % len(buyers)], Decimal(bid))
            if state == "sold":
                Auction.objects.filter(pk=a.pk).update(end_time=now - timedelta(minutes=5), start_time=now - timedelta(days=2))
                services.close_auction(a.pk)
                invoice_services.generate_invoice(a.pk)  # synchronous: the demo needs the PDF now
