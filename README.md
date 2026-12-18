# Gateway Auctions

Minimal online auction platform. Monorepo: `backend` (Django 5, DRF, Channels, Celery), `frontend` (Next.js 15), orchestrated with Docker Compose.

## Run

```bash
cp .env.example .env
docker compose up --build
```

| Service  | URL / role                              |
|----------|-----------------------------------------|
| frontend | http://localhost:3000                   |
| backend  | http://localhost:8000 (Daphne, ASGI)    |
| health   | http://localhost:8000/api/health/       |
| API docs | http://localhost:8000/api/docs/         |
| worker   | Celery worker                           |
| beat     | Celery Beat scheduler                   |
| db       | Postgres 16 (5432)                      |
| redis    | Redis 7 (6379)                          |

## Migrations and superuser

```bash
docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py createsuperuser
```

Django admin: http://localhost:8000/admin/

## Demo walkthrough

```bash
cp .env.example .env
docker compose up --build -d          # the backend applies migrations on start
docker compose exec backend python manage.py seed_demo   # safe to re-run
```

Open http://localhost:3000. All demo accounts use the password **demo12345**.

| Role | Login | Notes |
|---|---|---|
| Seller | `seller1@example.com` | Northside Auto Parts: 3 live lots, 1 sold, 1 scheduled, 1 draft |
| Seller | `seller2@example.com` | Kestrel Salvage: 2 live lots, 1 sold, 2 scheduled, 1 with no auction yet |
| Buyer | `buyer1@example.com` | Alice Morgan |
| Buyer | `buyer2@example.com` | Ben Carter |
| Buyer | `buyer3@example.com` | Chloe Evans |

The seed creates 12 lots with generated photos, 5 live auctions (ending in 5 to 52 minutes), 3 scheduled, 2 ended and sold with PDF invoices, 1 draft and 1 lot with no auction.

1. Browse **Live now** on the landing page and open the lot ending in 5 minutes.
2. Log in as `buyer2@example.com` and bid. Open the same lot as `buyer3@example.com` in a private window and watch the price update live.
3. Wait for the end (a bid in the last 2 minutes extends it). The winner sees **You won!** and downloads the PDF invoice.
4. As `buyer1@example.com`, open **My invoices** for the two pre-made invoices.
5. As `seller1@example.com`, open the **Dashboard** and **Sales**.

## Tests

```bash
docker compose exec backend pytest --cov        # fails under 80% on auctions + invoices
cd frontend && npm run lint && npm run typecheck && npm run build
```

End-to-end (Playwright, about 6 minutes because it waits for a real auction to end). It needs the stack running with `AUCTION_MIN_DURATION_MINUTES=1` (the `.env.example` default):

```bash
cd frontend
npx playwright install chromium     # or set PW_CHANNEL=chrome to use installed Chrome
npm run e2e
```

CI (`.github/workflows/ci.yml`) runs the backend tests with Postgres and Redis, plus frontend lint, typecheck and build.

## Security notes

- Throttling (per minute): login 10 and register 10 per IP, bids 30 per user. Override with `THROTTLE_LOGIN`, `THROTTLE_REGISTER`, `THROTTLE_BIDS`; set `NUM_PROXIES` behind a proxy.
- With `DEBUG=False`: HTTPS redirect, secure cookies, HSTS (1 year), and startup refuses a `dev-` `SECRET_KEY`. CORS and CSRF trust only the configured frontend origins. WebSockets check the `Origin` header against `ALLOWED_HOSTS`.
- The reserve price is returned only to the lot's owner (to edit it), never in public API responses or WebSocket messages. Bidder names are masked (`J*** S.`) except to the bidder themself and staff.
- Invoice PDFs live in `PRIVATE_MEDIA_ROOT` (or a private S3 bucket), never under `MEDIA_URL`, and are served only by `/api/invoices/{id}/download/`.

## Production notes

`docker-compose.prod.yml` runs the backend only, behind a shared Caddy that lives in its own repository: Daphne (HTTP + WebSockets), a one-shot `migrate` service, Celery worker and Beat, Postgres, Redis, and a file server for photos (photos and invoices are stored in Docker volumes, no S3). It publishes no ports. Full steps: DEPLOYMENT.md.

```bash
cp .env.prod.example .env.prod      # fill in secrets
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

- **Celery**: `celery -A config worker -l info` runs tasks (auction start/close, invoice PDFs). `celery -A config beat -l info` runs the 30s auction sweep and 60s invoice sweep. Run exactly one Beat. If Beat or the broker is down, auctions still close on the next sweep.
- **Backups**: dump Postgres daily and keep 14 days, for example a cron entry
  `0 3 * * * cd /opt/gateway-auctions && docker compose -f docker-compose.prod.yml --env-file .env.prod exec -T db pg_dump -U gateway gateway | gzip > /backups/gateway-$(date +\%F).sql.gz`.
  Back up the photos and invoices (`media` and `private_media` volumes, or the S3 buckets) too; see DEPLOYMENT.md. Invoices are legal records.
- **Scaling**: more Daphne or worker replicas work as is (Redis carries channels and rate-limit counters).

## Environment variables

See `.env.example`. Key ones:

| Variable | Purpose |
|---|---|
| `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` | Django core |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins |
| `POSTGRES_*` | Database connection |
| `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | Channels layer and Celery |
| `MEDIA_URL`, `MEDIA_ROOT`, `USE_S3`, `AWS_*` | Media storage (local by default, S3-compatible when `USE_S3=True`) |
| `CSRF_TRUSTED_ORIGINS`, `NUM_PROXIES`, `THROTTLE_*` | Security (see below) |
| `BUYERS_PREMIUM_PERCENT`, `COMPANY_*`, `INVOICE_PREFIX`, `PAYMENT_TERMS_TEXT` | Invoicing |
| `PRIVATE_MEDIA_ROOT` | Where invoice PDFs are stored |
| `AUCTION_MIN_DURATION_MINUTES` | Minimum auction length (default 10; `.env` sets 1 for local testing) |
| `NEXT_PUBLIC_API_URL` | API base URL used by the browser |
| `NEXT_PUBLIC_WS_URL` | WebSocket base URL (`wss://` in production); defaults to the API URL with `ws` |
| `DATABASE_URL`, `REDIS_URL` | Override the discrete `POSTGRES_*` settings / Redis default (used on Render) |
| `USE_S3`, `AWS_*` | Object storage for photos (public) and invoice PDFs (private); see DEPLOYMENT.md |
