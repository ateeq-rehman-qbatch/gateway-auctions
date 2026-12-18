from rest_framework.routers import SimpleRouter

from .views import LotViewSet

router = SimpleRouter()
router.register("", LotViewSet, basename="lot")
urlpatterns = router.urls
