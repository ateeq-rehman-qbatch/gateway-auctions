import pytest


@pytest.fixture(autouse=True)
def _auction_test_env(settings, monkeypatch):
    """No broker calls in tests; record scheduling instead. Fixed min duration."""
    settings.AUCTION_MIN_DURATION_MINUTES = 10
    # Throttle counters live in the cache: use an isolated, empty one per test.
    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "tests"}}
    from django.core.cache import cache

    cache.clear()
    settings.CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}
    calls = {"start": [], "close": [], "invoice": []}
    monkeypatch.setattr("apps.auctions.services.schedule_start", lambda a: calls["start"].append(a.pk))
    monkeypatch.setattr("apps.auctions.services.schedule_close", lambda a: calls["close"].append(a.pk))
    monkeypatch.setattr("apps.auctions.services.enqueue_invoice", lambda pk: calls["invoice"].append(pk))
    # pytest-django wraps tests in a transaction, so run on_commit hooks immediately.
    monkeypatch.setattr("django.db.transaction.on_commit", lambda fn, using=None, robust=False: fn())
    return calls


@pytest.fixture
def scheduled(_auction_test_env):
    return _auction_test_env
