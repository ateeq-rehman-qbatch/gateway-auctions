from rest_framework.throttling import SimpleRateThrottle, UserRateThrottle


class _PerIP(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class LoginThrottle(_PerIP):
    scope = "login"


class RegisterThrottle(_PerIP):
    scope = "register"


class BidThrottle(UserRateThrottle):
    """Per authenticated user, and only for placing bids (reading the history is free)."""

    scope = "bids"

    def allow_request(self, request, view):
        if request.method != "POST":
            return True
        return super().allow_request(request, view)
