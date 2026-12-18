from django.urls import re_path

from apps.auctions.consumers import AuctionConsumer

websocket_urlpatterns = [
    re_path(r"^ws/auctions/(?P<auction_id>\d+)/$", AuctionConsumer.as_asgi()),
]
