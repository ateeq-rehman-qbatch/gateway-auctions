from datetime import timedelta
from pathlib import Path

from decimal import Decimal

import dj_database_url
from decouple import Csv, config
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = config("SECRET_KEY", default="dev-insecure-change-me")
DEBUG = config("DEBUG", default=False, cast=bool)
# Comma-separated. Empty + DEBUG=True lets Django allow the loopback hosts automatically.
ALLOWED_HOSTS = config("ALLOWED_HOSTS", default="", cast=Csv())
# Render injects the service's public hostname; trust it so health checks and the default URL work.
_render_host = config("RENDER_EXTERNAL_HOSTNAME", default="")
if _render_host and _render_host not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_render_host)
# The frontend origin(s) only. The API authenticates with a bearer JWT (no cookies), so CORS does
# not need credentials; CSRF only matters for the session-based Django admin.
CORS_ALLOWED_ORIGINS = config("CORS_ALLOWED_ORIGINS", default="", cast=Csv())
CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOW_CREDENTIALS = False
CSRF_TRUSTED_ORIGINS = config("CSRF_TRUSTED_ORIGINS", default=",".join(CORS_ALLOWED_ORIGINS), cast=Csv())
# Origins allowed to open a WebSocket: the CORS origins plus any extras (e.g. "https://*.vercel.app").
WS_ALLOWED_ORIGINS = list(CORS_ALLOWED_ORIGINS) + config("WS_EXTRA_ALLOWED_ORIGINS", default="", cast=Csv())

if not DEBUG and SECRET_KEY.startswith("dev-"):
    raise ImproperlyConfigured("Set a real SECRET_KEY when DEBUG is False.")

INSTALLED_APPS = [
    "daphne",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "channels",
    "corsheaders",
    "django_filters",
    "rest_framework",
    "rest_framework_simplejwt",
    "drf_spectacular",
    "storages",
    "apps.accounts",
    "apps.lots",
    "apps.auctions",
    "apps.invoices",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# DATABASE_URL (Render, Heroku-style) wins; otherwise the discrete POSTGRES_* variables (local dev).
if config("DATABASE_URL", default=""):
    DATABASES = {
        "default": dj_database_url.config(
            default=config("DATABASE_URL"), conn_max_age=config("DB_CONN_MAX_AGE", default=60, cast=int)
        )
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": config("POSTGRES_DB", default="gateway"),
            "USER": config("POSTGRES_USER", default="gateway"),
            "PASSWORD": config("POSTGRES_PASSWORD", default="gateway"),
            "HOST": config("POSTGRES_HOST", default="db"),
            "PORT": config("POSTGRES_PORT", default="5432"),
        }
    }

REDIS_URL = config("REDIS_URL", default="redis://redis:6379/0")

CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {"hosts": [REDIS_URL]},
    }
}

# Shared across processes so rate limits hold with several workers.
CACHES = {"default": {"BACKEND": "django.core.cache.backends.redis.RedisCache", "LOCATION": REDIS_URL}}

CELERY_BROKER_URL = config("CELERY_BROKER_URL", default=REDIS_URL)
CELERY_RESULT_BACKEND = config("CELERY_RESULT_BACKEND", default=REDIS_URL)
CELERY_TIMEZONE = "UTC"
CELERY_BEAT_SCHEDULE = {
    "auction-sweep": {"task": "auctions.sweep", "schedule": 30.0},
    "invoice-sweep": {"task": "invoices.sweep", "schedule": 60.0},
}

# Minimum auction length. 10 in production; lower it in dev to try short auctions.
AUCTION_MIN_DURATION_MINUTES = config("AUCTION_MIN_DURATION_MINUTES", default=10, cast=int)

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-gb"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = config("MEDIA_URL", default="/media/")
MEDIA_ROOT = config("MEDIA_ROOT", default=str(BASE_DIR / "media"))

# Static files: collected at build time and served by WhiteNoise (no manifest, so tests need no collectstatic).
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}

# USE_S3=True moves lot photos to S3-compatible object storage (django-storages) and invoice PDFs to a
# PRIVATE location. Without it, everything stays on the local filesystem.
USE_S3 = config("USE_S3", default=False, cast=bool)
if USE_S3:
    AWS_ACCESS_KEY_ID = config("AWS_ACCESS_KEY_ID")
    AWS_SECRET_ACCESS_KEY = config("AWS_SECRET_ACCESS_KEY")
    AWS_S3_REGION_NAME = config("AWS_S3_REGION_NAME", default=None) or None
    AWS_S3_ENDPOINT_URL = config("AWS_S3_ENDPOINT_URL", default=None) or None  # R2 / Spaces / MinIO; empty for AWS
    AWS_S3_SIGNATURE_VERSION = "s3v4"
    AWS_S3_FILE_OVERWRITE = False
    AWS_STORAGE_BUCKET_NAME = config("AWS_STORAGE_BUCKET_NAME")
    # Public photos: bucket policy / CDN grants read (no per-object ACLs, which new buckets disallow).
    AWS_DEFAULT_ACL = None
    AWS_QUERYSTRING_AUTH = False
    AWS_S3_CUSTOM_DOMAIN = config("AWS_S3_CUSTOM_DOMAIN", default=None) or None  # CDN host, e.g. cdn.example.com
    STORAGES["default"] = {
        "BACKEND": "storages.backends.s3.S3Storage",
        "OPTIONS": {"location": config("AWS_MEDIA_PREFIX", default="media")},
    }
    # Invoices: a separate bucket (recommended) or the same bucket under a private prefix. Never public.
    AWS_PRIVATE_BUCKET_NAME = config("AWS_PRIVATE_BUCKET_NAME", default=AWS_STORAGE_BUCKET_NAME)
    AWS_PRIVATE_PREFIX = config("AWS_PRIVATE_PREFIX", default="private")
    AWS_PRIVATE_URL_EXPIRE = config("AWS_PRIVATE_URL_EXPIRE", default=300, cast=int)  # presigned URL seconds

# Invoices are private: stored outside MEDIA_ROOT and only served through the authenticated API.
PRIVATE_MEDIA_ROOT = config("PRIVATE_MEDIA_ROOT", default=str(BASE_DIR / "private_media"))

# ---- Invoicing (all overridable by environment) ----
BUYERS_PREMIUM_PERCENT = config("BUYERS_PREMIUM_PERCENT", default="10.00", cast=Decimal)
COMPANY_NAME = config("COMPANY_NAME", default="Gateway Auctions")
COMPANY_ADDRESS = config("COMPANY_ADDRESS", default="1 Gateway Street, London, EC1A 1AA, United Kingdom")
COMPANY_VAT_NUMBER = config("COMPANY_VAT_NUMBER", default="GB123456789")
COMPANY_EMAIL = config("COMPANY_EMAIL", default="accounts@gatewayauctions.example")
INVOICE_PREFIX = config("INVOICE_PREFIX", default="GA")
INVOICE_DUE_DAYS = config("INVOICE_DUE_DAYS", default=7, cast=int)
PAYMENT_TERMS_TEXT = config("PAYMENT_TERMS_TEXT", default="Payment due within 7 days of the auction end.")

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AUTH_USER_MODEL = "accounts.User"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 12,
    "DEFAULT_FILTER_BACKENDS": ("django_filters.rest_framework.DjangoFilterBackend",),
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_RATES": {
        "login": config("THROTTLE_LOGIN", default="10/min"),  # per IP
        "register": config("THROTTLE_REGISTER", default="10/min"),  # per IP
        "bids": config("THROTTLE_BIDS", default="30/min"),  # per user
    },
    "NUM_PROXIES": config("NUM_PROXIES", default=None, cast=lambda v: int(v) if v not in (None, "") else None),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Gateway Auctions API",
    "VERSION": "0.1.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

# ---- Production hardening (only when DEBUG is off) ----
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")  # TLS terminates at the proxy
    SECURE_SSL_REDIRECT = config("SECURE_SSL_REDIRECT", default=True, cast=bool)
    SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]  # platform health checks may arrive over plain HTTP
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SESSION_COOKIE_HTTPONLY = True
    SECURE_HSTS_SECONDS = config("SECURE_HSTS_SECONDS", default=31536000, cast=int)
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = "same-origin"
    X_FRAME_OPTIONS = "DENY"
