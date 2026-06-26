# Bloom Flower Mini App — Project Notes

## Purpose
Portfolio Telegram Mini App for a premium flower boutique. Users can view catalog, add bouquets to cart/favorites, submit delivery orders, and admin receives Telegram notifications.

## Local Project
- Local path: `/Users/vyacheslavbabenko/Documents/Codex/My Landing Portfolio/flower_shop_bloom-miniapp`
- Main stack: Next.js, TypeScript, Telegram Mini App WebApp bridge, PostgreSQL, Docker, Caddy
- Important folders:
  - `app/` — Next.js App Router UI/API
  - `src/data/products.ts` — bouquet catalog data
  - `src/lib/orders.ts` — order formatting/shared helpers
  - `app/api/orders/route.ts` — order API, PostgreSQL insert, Telegram notification
  - `public/assets/` — local images and bot avatar
  - `db/schema.sql` — PostgreSQL schema
- Keep secrets only in `.env`. Do not commit or print token values.

## Public Deployment
- Public URL: `https://bloom.186.246.8.84.sslip.io`
- Server project path: `/opt/flower-shop-bloom-miniapp`
- Server access key on Mac: `~/.ssh/family_dent_deploy`
- Caddy reverse proxy: `bloom.186.246.8.84.sslip.io -> 127.0.0.1:8001`
- Docker compose runs:
  - `flower-shop-bloom-miniapp-app-1`
  - `flower-shop-bloom-miniapp-postgres-1`

## Telegram
- Bot username: `BloomFlowerMiniAppBot`
- Bot menu button points to `https://bloom.186.246.8.84.sslip.io`
- Bot avatar file: `public/assets/bloom-bot-avatar.jpg`
- `.env` keys used locally/server-side:
  - `TELEGRAM_BOT_TOKEN`
  - `ADMIN_CHAT_ID`
  - `NEXT_PUBLIC_APP_URL`
  - `POSTGRES_DB`
  - `POSTGRES_USER`
  - `POSTGRES_PASSWORD`
  - `DATABASE_URL`
- Telegram API on server uses `extra_hosts` mapping for `api.telegram.org`.

## Common Local Commands
```bash
cd "/Users/vyacheslavbabenko/Documents/Codex/My Landing Portfolio/flower_shop_bloom-miniapp"
PATH=/private/tmp/node-v24.14.0-darwin-x64/bin:$PATH npm run typecheck
PATH=/private/tmp/node-v24.14.0-darwin-x64/bin:$PATH npm run build
PATH=/private/tmp/node-v24.14.0-darwin-x64/bin:$PATH npm run dev -- --hostname 127.0.0.1 --port 3011
```

## Common Server Commands
```bash
ssh -i ~/.ssh/family_dent_deploy root@186.246.8.84
cd /opt/flower-shop-bloom-miniapp
docker compose ps
docker compose logs --tail=100 app
docker compose up -d --build
curl -I https://bloom.186.246.8.84.sslip.io
```

## Current Features
- Home screen with Bloom banner, menu tiles, popular bouquets, promo block, bottom nav.
- Catalog with 10 bouquets.
- Product detail, cart, checkout form.
- Favorites screen works via browser `localStorage`.
- Top bar buttons are functional: close app, home/top, dropdown menu.
- Orders are saved to PostgreSQL and sent to admin Telegram chat.

## Notes
- Do not delete or overwrite `.env` files.
- Do not expose `TELEGRAM_BOT_TOKEN`, `ADMIN_CHAT_ID`, or DB password in chat/logs.
- Before deploying, run `npm run typecheck` and `npm run build` locally when possible.
- If updating server, transfer code without `.env`, `node_modules`, `.next`, screenshots, and then run `docker compose up -d --build` on the server.

## Admin CRM
- Admin login URL: `https://bloom.186.246.8.84.sslip.io/admin/login`
- Admin credentials are stored locally in `ADMIN_ACCESS.txt` and in `.env` as `ADMIN_PASSWORD`; do not commit or print them.
- First CRM stage includes: login, dashboard stats, orders table, order card, status changes.
- Statuses: `new`, `accepted`, `assembling`, `courier`, `delivered`, `cancelled`.
- Bouquet management and promo codes are planned for later stages.

## CRM Stage 2 - Catalog And Promocodes
- Added admin tabs for Orders, Bouquets, and Promocodes.
- Products are now stored in PostgreSQL and seeded from the original 10 bouquets on first run.
- Public Mini App loads active bouquets from `/api/products` with local fallback.
- Admin can edit bouquet name, category, price, description, photo URL, badge, active flag, popular flag, and sort order.
- Admin can add/edit promocodes with discount percent and active flag.
- Production check passed on `https://bloom.186.246.8.84.sslip.io/admin/login`.

## Promo Code Checkout Stage
- Added public promocode validation endpoint `/api/promocodes/validate`.
- Cart and checkout support `BLOOM10`, showing subtotal, discount, and final total.
- Orders store subtotal, discount amount, promo code, promo discount percent, and final total.
- Admin order details display promocode discount summary.
- Added 2 GB swap on VPS to protect the 1 GB RAM server from Docker/Next build pressure.
- Deployed using local prebuilt `.next` artifacts to avoid heavy server-side Next build.
- Production checks passed: public promo UI, API validation, test order #6, Telegram admin notification, and CRM discount display.

## Telegram Admin Commands
- Added `/api/telegram/webhook` for Telegram bot commands.
- Webhook is protected by `TELEGRAM_WEBHOOK_SECRET` and Telegram secret-token header.
- `/start` opens Bloom Mini App for clients; admins also see a CRM button.
- Admin-only commands: `/admin`, `/orders`, `/bouquets`, `/promocodes`, `/help`.
- Admin access is checked against `ADMIN_CHAT_ID`; other users do not receive CRM links.
- CRM supports direct tab links via `/admin/login?tab=orders|products|promocodes`.
- Production checks passed: webhook endpoint, secret-protected test update, and CRM `tab=products` login flow.

## Telegram Admin Auto Login
- Added `/api/admin/telegram-login` for admin-only CRM links from Telegram.
- `/admin`, `/orders`, `/bouquets`, and `/promocodes` now generate signed links that set the admin session cookie and open the selected CRM tab without typing the password.
- Signed links are valid for 20 minutes; if a link expires, send `/admin` again in Telegram.
- Invalid or expired links redirect to `https://bloom.186.246.8.84.sslip.io/admin/login`.
- The normal password login remains as a backup and stores the admin session cookie for repeat use in the same browser.
- Security note: only `ADMIN_CHAT_ID` receives admin links; do not forward those temporary links to other people.
- Production checks passed: invalid-link fallback, signed-link redirect to dashboard with cookie, webhook `/admin` test message.

## Admin Product Image Upload
- Added admin-only upload endpoint: `/api/admin/upload`.
- Admin bouquet editor now supports selecting JPG, PNG, or WebP files up to 6 MB.
- Uploaded image URL is inserted into the bouquet draft; admin still needs to click `Сохранить букет` to apply it to the storefront.
- Uploaded files are stored under `/uploads/products/...` and served by `/uploads/products/[file]`.
- Docker Compose mounts `./uploads:/app/public/uploads`, so uploaded product photos survive container rebuilds and restarts.
- The old `Фото URL` field remains available for external image URLs.
- Production checks passed: unauthorized upload returns 401, authorized upload returns 200, uploaded image URL returns 200, test upload file removed, admin product UI contains upload block.

## n8n Automation Hook
- Added optional outbound n8n webhook integration for new orders.
- Code path: `src/lib/n8n.ts`, called from `app/api/orders/route.ts` after order save.
- Env keys:
  - `N8N_ORDER_WEBHOOK_URL` - production n8n Webhook URL for `order.created`.
  - `N8N_WEBHOOK_SECRET` - optional shared secret sent as `X-Bloom-Webhook-Secret`.
- If `N8N_ORDER_WEBHOOK_URL` is empty, orders continue normally and API returns `automation: { enabled: false, sent: false }`.
- If n8n is down, order saving and Telegram admin notification are not blocked.
- Created separate local automation folder: `/Users/vyacheslavbabenko/Documents/Codex/My Landing Portfolio/flower_shop_bloom-miniapp/automation/n8n`.
- Automation folder contains README, sample payload, `.env.example`, and workflow outline for Telegram + Google Sheets.
- Production check passed with test order #8: n8n disabled state returned correctly and app logs stayed clean.

## Automation Folder Location
- n8n automation materials now live inside the Bloom project at `automation/n8n`.
- This keeps project-specific automation docs, payload examples, and future workflow exports together with the Mini App.
- If needed later, `automation/n8n` can still be split into a separate private repository.

## Server Cleanup 2026-06-26
- Cleaned Docker only; did not touch `.env`, PostgreSQL volume, uploads, or active containers.
- Removed stopped failed container `crazy_cerf`.
- Removed old unused Bloom image tags: `telegram-login-prebuilt`, `admin-webhook-prebuilt`, `promo-prebuilt`, and `backup-before-promo-20260625172431`.
- Pruned dangling images and Docker build cache.
- Disk changed from about `9.5G used / 4.1G free` to about `6.2G used / 7.3G free` on `/`.
- Active containers after cleanup: Bloom app, Bloom PostgreSQL, Family Dent app.
- Post-cleanup checks passed: Bloom home `200`, Bloom `/api/products` OK, Family Dent health `healthy`.

## GitHub Repository
- Private GitHub repository: `git@github.com:slavabk-git/flower_shop_bloom-miniapp.git`.
- Local repo initialized on branch `main`.
- Initial commit: `410990e Initial Bloom mini app portfolio project`.
- Deploy key used locally: `~/.ssh/bloom_github` with public key title `bloom-miniapp-deploy-key`.
- First push to `origin/main` completed successfully.
- Secrets are ignored: `.env`, `ADMIN_ACCESS.txt`, `node_modules`, `.next`, test results, real uploaded files.

