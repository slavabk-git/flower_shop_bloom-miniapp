# Bloom n8n Automation

Отдельная папка для будущего репозитория n8n-автоматизации Bloom.

## Что уже готово в Bloom

Bloom Mini App умеет отправлять событие `order.created` на n8n Webhook.

Нужно будет указать в `.env` проекта Bloom:

```env
N8N_ORDER_WEBHOOK_URL=https://your-n8n-domain/webhook/bloom-order-created
N8N_WEBHOOK_SECRET=your-random-secret
```

После этого каждый новый заказ будет уходить в n8n.

## Первый сценарий для портфолио

1. n8n Webhook принимает новый заказ Bloom.
2. Проверяет заголовок `X-Bloom-Webhook-Secret`.
3. Формирует красивое уведомление.
4. Отправляет сообщение администратору в Telegram.
5. Добавляет строку заказа в Google Sheets.

## Payload от Bloom

Пример тела запроса лежит в `sample-order-created-payload.json`.

Главные поля:

- `event`: `order.created`
- `source`: `bloom-miniapp`
- `order.id`: номер заказа
- `order.customer.name`: имя клиента
- `order.customer.phone`: телефон клиента
- `order.delivery.address`: адрес доставки
- `order.delivery.date`: дата доставки
- `order.delivery.window`: интервал доставки
- `order.items`: состав заказа
- `order.money.total`: итоговая сумма

## Важно

Эту папку можно потом вынести в отдельный приватный GitHub-репозиторий, например:

`bloom-n8n-automation`

Секреты и настоящие webhook URL не коммитить.
