from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import AuctionViewSet, CreateForLotView

router = SimpleRouter()
router.register("", AuctionViewSet, basename="auction")

urlpatterns = [
    path("lots/<int:lot_id>/auction/", CreateForLotView.as_view(), name="lot-auction-create"),
    *router.urls,
]
