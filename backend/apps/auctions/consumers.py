import logging

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.utils import timezone
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import User

from . import services
from .models import Auction, Status

log = logging.getLogger(__name__)
PUBLIC = (Status.SCHEDULED, Status.LIVE, Status.ENDED)


class AuctionConsumer(AsyncJsonWebsocketConsumer):
    """Read-only live feed for one auction. Bids go through the REST API."""

    async def connect(self):
        self.auction_id = int(self.scope["url_route"]["kwargs"]["auction_id"])
        self.group = services.group_name(self.auction_id)
        self.user_id = self._user_id_from_token()
        self.is_staff = await self._is_staff()
        self.joined = False

        snap = await self._snapshot()
        if snap is None:
            await self.close(code=4404)
            return
        await self.channel_layer.group_add(self.group, self.channel_name)
        self.joined = True
        await self.accept()
        await self.send_json({"type": "snapshot", **snap})

    async def disconnect(self, code):
        if getattr(self, "joined", False):
            await self.channel_layer.group_discard(self.group, self.channel_name)

    async def receive_json(self, content, **kwargs):
        # Read-only socket: anything the client sends is ignored.
        return

    async def auction_event(self, message):
        data = dict(message["data"])
        bidder_id = data.pop("_bidder_id", None)
        bidder_name = data.pop("_bidder_name", None)
        winner_id = data.pop("_winner_id", None)
        winner_name = data.pop("_winner_name", None)
        if message["event"] == "bid_placed":
            data["you_are_highest"] = bool(self.user_id and bidder_id == self.user_id)
            if bidder_name and self._may_see(bidder_id):
                data["bidder"] = bidder_name
                data["bid"] = {**data["bid"], "bidder": bidder_name}
        elif message["event"] == "auction_ended" and winner_name and self._may_see(winner_id):
            data["winner"] = winner_name
        await self.send_json(
            {"type": message["event"], **data, "server_time": timezone.now().isoformat()}
        )

    def _may_see(self, subject_id) -> bool:
        """Identities are masked for everyone except the person themself and staff."""
        return self.is_staff or bool(self.user_id and subject_id == self.user_id)

    def _user_id_from_token(self):
        raw = self.scope.get("query_string", b"").decode()
        for part in raw.split("&"):
            key, _, value = part.partition("=")
            if key == "token" and value:
                try:
                    return int(AccessToken(value)["user_id"])
                except (TokenError, KeyError, ValueError):
                    return None  # bad token: treat as anonymous, don't reject a public feed
        return None

    @database_sync_to_async
    def _is_staff(self):
        if not self.user_id:
            return False
        return User.objects.filter(pk=self.user_id, is_staff=True, is_active=True).exists()

    @database_sync_to_async
    def _snapshot(self):
        a = Auction.objects.filter(pk=self.auction_id, status__in=PUBLIC).first()
        return services.snapshot(a, self.user_id, self.is_staff) if a else None
