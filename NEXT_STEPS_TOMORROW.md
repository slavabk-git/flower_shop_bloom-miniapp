# Bloom MiniApp - памятка на завтра

Дата: 25 июня 2026

## Что сделали сегодня

- Добавили CRM/admin-часть для Bloom: заказы, букеты, промокоды.
- Добавили промокод `BLOOM10` в корзину и оформление заказа.
- Заказы сохраняются в PostgreSQL и отображаются в CRM.
- Добавили Telegram admin-команды:
  - `/admin`
  - `/orders`
  - `/bouquets`
  - `/promocodes`
  - `/help`
- Добавили защищенный webhook Telegram: `/api/telegram/webhook`.
- Добавили admin auto-login route: `/api/admin/telegram-login`.
- Теперь кнопки из Telegram для админа должны открывать CRM без ручного ввода пароля.
- Ссылки из Telegram временные, действуют 20 минут.
- Если ссылка устарела, нужно снова отправить `/admin` в Telegram.
- Обычный парольный вход остается запасным вариантом.

## Важное по безопасности

- Секреты не печатать в чат:
  - `TELEGRAM_BOT_TOKEN`
  - `ADMIN_CHAT_ID`
  - `TELEGRAM_WEBHOOK_SECRET`
  - `ADMIN_PASSWORD`
  - `ADMIN_SESSION_SECRET`
  - данные PostgreSQL
- Admin-ссылки из Telegram не пересылать другим людям, они временно дают вход в CRM.

## Текущий сервер

- URL: https://bloom.186.246.8.84.sslip.io
- Server path: `/opt/flower-shop-bloom-miniapp`
- Docker services:
  - `app`
  - `postgres`
- App port behind Caddy: `127.0.0.1:8001 -> 3000`
- На VPS добавлен swap 2 GB, чтобы сборки Next/Docker не падали от нехватки памяти.

## Что проверить завтра первым делом

1. Открыть Telegram-бот Bloom.
2. Написать `/admin`.
3. Нажать кнопки:
   - `Заказы`
   - `Букеты`
   - `Промокоды`
4. Убедиться, что CRM открывается без ввода пароля.
5. Если просит пароль, проверить:
   - не прошло ли больше 20 минут с момента получения кнопки;
   - открывается ли новая кнопка после повторной команды `/admin`;
   - нет ли ошибок в логах app-контейнера.

## Последняя важная техническая история

- После локальной `pnpm` сборки на сервере появилась ошибка `Cannot find package pg-*`.
- Причина: локальная pnpm/Next сборка и серверный npm runtime оказались несовместимы.
- Исправление: пересобрали Docker-образ прямо на сервере через `docker compose build app`, чтобы `.next` и `node_modules` были из одной среды.
- После этого `/api/products` снова отдает данные из PostgreSQL.

## Команды для проверки сервера

```bash
ssh -i ~/.ssh/family_dent_deploy root@186.246.8.84
cd /opt/flower-shop-bloom-miniapp
docker compose ps
docker compose logs --tail=100 app
curl -I https://bloom.186.246.8.84.sslip.io
```

## Команды для пересборки на сервере, если понадобится

```bash
cd /opt/flower-shop-bloom-miniapp
docker compose build app
docker compose up -d --no-deps app
docker compose ps
```

## Локальная папка проекта

`/Users/vyacheslavbabenko/Documents/Codex/My Landing Portfolio/flower_shop_bloom-miniapp`

## Следующий этап

- Дотестировать admin auto-login из Telegram.
- Если все хорошо, можно улучшать CRM:
  - загрузка фото букетов через админку;
  - более удобная карточка заказа;
  - фильтры по статусам;
  - простая статистика продаж;
  - подготовка к будущей автоматизации через n8n.

## Проверка 26 июня 2026

- Сервер сейчас не перегружен: load average около `0.08-0.23`, приложение Bloom и Family Dent запущены.
- Диск занят примерно на 74%: `/dev/sda1` около `10 GB` из `14 GB`.
- Код проектов в `/opt` занимает около `4 MB`; PostgreSQL volume Bloom около `48 MB`.
- Основное место занимают Docker-образы и build cache:
  - несколько старых Bloom image tags примерно по `1 GB` каждый;
  - build cache около `4 GB`;
  - текущий Bloom image около `1 GB`;
  - Family Dent image около `177 MB`;
  - Postgres image около `420 MB`.
- Admin auto-login проверен для вкладок `orders`, `products`, `promocodes`: все дают redirect в CRM и ставят cookie.
- Webhook `/admin` отправил свежую Telegram-клавиатуру, ответ `ok`.
- Логи app-контейнера чистые, ошибка `pg-*` не повторялась после серверной npm/Docker пересборки.

## Возможная безопасная очистка, если понадобится место

Не делать автоматически без подтверждения. Можно освободить несколько GB, удалив неиспользуемые старые Docker-образы Bloom и build cache. Важно не удалять активные контейнеры, `.env`, volume PostgreSQL и текущий `flower-shop-bloom-miniapp-app:latest`.

