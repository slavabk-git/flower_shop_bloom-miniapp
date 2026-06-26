# Bloom Telegram Mini App

Premium Telegram Mini App concept for a flower boutique.

## Stack

- Next.js
- TypeScript
- Telegram Mini Apps SDK
- PostgreSQL
- Docker

## MVP Features

- Bloom home screen
- Catalog
- Product cards
- Cart
- Checkout
- PostgreSQL order storage
- Telegram admin notification for new orders

## Local Setup

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000`.

## Server Setup

```bash
docker compose up -d --build
```

Caddy should reverse proxy your domain to `127.0.0.1:3000`.

## Secrets

Do not commit `.env`, bot tokens, passwords, VPN configs, or server credentials.
