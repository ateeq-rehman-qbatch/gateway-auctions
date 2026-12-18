# Deploying Gateway Auctions

Frontend (Next.js) on **Vercel**, backend (Django + Channels + Celery) on **Render**, photos and invoice PDFs in **S3-compatible object storage**.

```
Browser ──https──> Vercel (Next.js)
   │
   ├──https──> Render web service "gateway-api"  (Daphne: REST + WebSockets)
   └──wss────>        │
                      ├── Render Postgres "gateway-db"
                      ├── Render Key Value "gateway-redis"  (Channels layer, cache, Celery broker)
                      └── S3: public bucket (photos) + private bucket (invoice PDFs)
Render worker "gateway-worker": celery worker + beat (closes auctions, generates invoices)
```

Pick one Render region (the Blueprint uses `frankfurt`) and keep the bucket in a nearby region.

---

## 1. Create the storage buckets (S3 shown; R2/Spaces/MinIO work via `AWS_S3_ENDPOINT_URL`)

Two buckets are recommended. One bucket with the `media/` and `private/` prefixes also works (leave `AWS_PRIVATE_BUCKET_NAME` equal to the main bucket).

1. **Public bucket** (e.g. `gateway-auctions-media`): lot photos are written under `media/`.
   - Object Ownership: *Bucket owner enforced* (ACLs disabled). The app sets no per-object ACLs.
   - Turn off "Block public access" **for this bucket only**, then add a policy allowing public reads of the photos prefix only:
     ```json
     {"Version":"2012-10-17","Statement":[{"Sid":"PublicReadPhotos","Effect":"Allow","Principal":"*",
       "Action":"s3:GetObject","Resource":"arn:aws:s3:::gateway-auctions-media/media/*"}]}
     ```
   - Optional: put CloudFront (or another CDN) in front and set `AWS_S3_CUSTOM_DOMAIN` to its host.
2. **Private bucket** (e.g. `gateway-auctions-invoices`): invoice PDFs. Leave **Block all public access ON**. No bucket policy. Enable default encryption.
3. **IAM user** with programmatic access and only this policy (replace names):
   ```json
   {"Version":"2012-10-17","Statement":[
     {"Effect":"Allow","Action":["s3:PutObject","s3:GetObject","s3:DeleteObject"],
      "Resource":["arn:aws:s3:::gateway-auctions-media/*","arn:aws:s3:::gateway-auctions-invoices/*"]},
     {"Effect":"Allow","Action":"s3:ListBucket",
      "Resource":["arn:aws:s3:::gateway-auctions-media","arn:aws:s3:::gateway-auctions-invoices"]}]}
   ```
   Save the access key id and secret.

Invoice PDFs are never public. The browser downloads them from `GET /api/invoices/<id>/download/`, which checks that the caller is the buyer, the seller or staff, then streams the file from the private bucket. Presigned URLs (5 minutes, `AWS_PRIVATE_URL_EXPIRE`) are used only server-side.

## 2. Deploy the backend with the Render Blueprint

1. Push the repo to GitHub/GitLab.
2. Render dashboard → **New → Blueprint** → select the repo. Render reads `render.yaml` and shows: `gateway-db` (Postgres), `gateway-redis` (Key Value), `gateway-api` (web), `gateway-worker` (worker).
3. Fill the prompted (`sync: false`) values:

| Variable | Service | Value |
|---|---|---|
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | web, worker | IAM user keys |
| `AWS_STORAGE_BUCKET_NAME` | web, worker | public bucket name |
| `AWS_PRIVATE_BUCKET_NAME` | web, worker | private bucket name |
| `AWS_S3_REGION_NAME` | web, worker | e.g. `eu-central-1` |
| `AWS_S3_ENDPOINT_URL` | web, worker | blank for AWS; set for R2/Spaces/MinIO |
| `AWS_S3_CUSTOM_DOMAIN` | web, worker | blank, or your CDN host |
| `CORS_ALLOWED_ORIGINS` | web | put a placeholder now (`https://example.com`); real value in step 4 |
| `CSRF_TRUSTED_ORIGINS` | web | same placeholder |
| `ALLOWED_HOSTS` | web | blank for now (the `*.onrender.com` host is added automatically) |

4. Click **Apply**. Render builds the Docker image (installs WeasyPrint libraries, runs `collectstatic`), runs `python manage.py migrate --noinput` as the pre-deploy command, then starts Daphne. The service is live when `https://<gateway-api>.onrender.com/api/health/` returns `{"status": "ok"}`.

Already wired for you: `DATABASE_URL` (from the database), `REDIS_URL` (from Key Value; used for Channels, the cache and the Celery broker/result backend), a generated `SECRET_KEY`, `DEBUG=False`, `USE_S3=True`, `NUM_PROXIES=1`. `DEBUG=False` switches on secure cookies, HSTS and `SECURE_PROXY_SSL_HEADER`.

> The pre-deploy command and a single-instance worker need a paid Render plan (the Blueprint uses `starter`).

## 3. Deploy the frontend on Vercel

1. Vercel → **Add New → Project** → import the same repo.
2. **Root Directory: `frontend`**. Framework preset: Next.js (auto-detected).
3. Environment variables (Production, and Preview if you use previews):

| Variable | Example |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://gateway-api.onrender.com` |
| `NEXT_PUBLIC_WS_URL` | `wss://gateway-api.onrender.com` |
| `NEXT_PUBLIC_MEDIA_URL` | `https://gateway-auctions-media.s3.eu-central-1.amazonaws.com` (or the CDN URL) |

   `NEXT_PUBLIC_*` values are baked in at build time: change one → redeploy.
4. Deploy. Note the production URL, e.g. `https://gateway-auctions.vercel.app`.

## 4. Post-deploy order (important)

1. Deploy the **backend** (step 2).
2. Deploy the **frontend** (step 3) and copy its URL.
3. In Render → `gateway-api` → Environment, set, with **no trailing slashes**:
   - `CORS_ALLOWED_ORIGINS` = `https://gateway-auctions.vercel.app`
   - `CSRF_TRUSTED_ORIGINS` = `https://gateway-auctions.vercel.app,https://gateway-api.onrender.com` (the API origin is needed for `/admin/` login)
   - `ALLOWED_HOSTS` = your custom API domain, if any (comma-separated). Not needed for `*.onrender.com`.
   - Custom frontend domains: list every origin, comma-separated.
4. **Redeploy the backend** (Manual Deploy → Deploy latest commit; saving env vars also triggers it).

The WebSocket origin check uses the same list: a browser may only open `wss://…/ws/auctions/<id>/` from an origin in `CORS_ALLOWED_ORIGINS` (plus anything in the optional `WS_EXTRA_ALLOWED_ORIGINS`, e.g. `https://*.vercel.app` if you want preview deployments to bid live). If the socket shows "closed" in the browser with a 403 on the handshake, this list is wrong.

## 5. Create the admin user

Render → `gateway-api` → **Shell**:

```bash
python manage.py createsuperuser
```

Then sign in at `https://<api-host>/admin/`.

## Alternative: backend behind a shared Caddy

Instead of Render (step 2), run the backend on a server where one Caddy already serves ports 80 and
443 for every application (the `edge-proxy` repository, `/opt/caddy` on the host).
`docker-compose.prod.yml` runs Daphne, the Celery worker, Beat, Postgres, Redis and a small file server
for photos, and publishes no ports. Vercel (step 3) stays the same.

**No S3 needed: skip step 1.** Photos and invoice PDFs are stored on the server, in the Docker volumes
`media` and `private_media`. Photos are public at `https://<api-host>/media/`; invoices are only
reachable through the API's permission check.

1. Point the API hostname's DNS at the server.
2. Clone this repository to `/opt/gateway-auctions` and create the settings file there, then fill it in:
   ```bash
   install -m 600 .env.prod.example .env.prod
   ```
3. Start it. This also creates the `gateway-auctions` network that Caddy joins:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
   ```
   The same command with `ps` must show `gateway-auctions-api` as healthy. Always pass both options:
   plain `docker compose` means the development stack.
4. Only then, deploy the matching edge-proxy change: `git pull` and `docker compose up -d` in
   `/opt/caddy`. Joining a network recreates Caddy, so every site on the server drops for a few seconds.
5. Create the admin user:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.prod exec gateway-auctions-api python manage.py createsuperuser
   ```
6. In Vercel, set `NEXT_PUBLIC_API_URL` to `https://<api-host>` and `NEXT_PUBLIC_WS_URL` to
   `wss://<api-host>`, leave `NEXT_PUBLIC_MEDIA_URL` unset, redeploy, and run the smoke test below
   (photo URLs point at the API host here, not a bucket).

Update later with `git pull`, then the `up -d --build` command from step 3; migrations run first. After
editing `.env.prod`, run it again (`restart` keeps the old values). Changing `POSTGRES_PASSWORD` after
the first start does not change the database's own password.

Back up the database, photos and invoices daily, and copy them off the server; this disk holds the only
copy (invoices are legal records):

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > gateway-$(date +%F).sql.gz
```

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod exec -T gateway-auctions-api tar czf - -C /app media private_media > gateway-files-$(date +%F).tar.gz
```

Never run `down -v` on this stack: it deletes the database, the photos and the invoices.

## 6. Smoke-test checklist

- [ ] `GET https://<api-host>/api/health/` → `{"status":"ok"}`; the Vercel site loads with no CORS errors in the console.
- [ ] **Login**: register a seller and a buyer (or use the admin account); both can log in and refresh the page while staying signed in.
- [ ] **Create a lot** as the seller with 2+ photos. The photos render on the lot page, and the image URL points at the bucket/CDN host (not the API).
- [ ] **Live bid over WebSocket**: schedule an auction (minimum 10 minutes; see `AUCTION_MIN_DURATION_MINUTES`). Open it in two browsers as different buyers; place a bid in one and see the price and bid list update instantly in the other. The connection badge shows "live".
- [ ] **Ended auction → PDF invoice**: after the end time the worker (`gateway-worker` logs: `auctions.sweep`) closes the auction, the winner gets an invoice, and within ~1–2 minutes `invoices.sweep` generates the PDF. The buyer can download it from the UI. Confirm in the private bucket that the object exists, that a direct unauthenticated URL to it returns 403, and that a different user gets 403 from `/api/invoices/<id>/download/`.
- [ ] Render worker log shows beat scheduling every 30s/60s and no tracebacks.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `DisallowedHost` / 400 on the API | host not in `ALLOWED_HOSTS` (custom domain) |
| Browser CORS error | `CORS_ALLOWED_ORIGINS` has a trailing slash, wrong scheme, or was not redeployed |
| WebSocket 403 | origin missing from `CORS_ALLOWED_ORIGINS`/`WS_EXTRA_ALLOWED_ORIGINS`; or `NEXT_PUBLIC_WS_URL` uses `ws://` on an https site |
| Photos 403 / not loading | public-read policy missing on `media/*`, or `NEXT_PUBLIC_MEDIA_URL` host differs from the photo URL host (next/image `remotePatterns`) |
| Invoices stay "generating" | worker not running, or its AWS vars are missing |
| Auctions never close | more than one worker, or none: keep `numInstances: 1` |
| Admin login 403 (CSRF) | add the API origin to `CSRF_TRUSTED_ORIGINS` |

## Local development

Unchanged: `docker compose up` (see README). `USE_S3` defaults to off, so media and invoices stay on the local filesystem. Copy `frontend/.env.example` to `frontend/.env.local` when running Next.js outside Docker.
