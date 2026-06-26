import { NextResponse } from 'next/server';
import { Client } from 'pg';
import { formatOrderMessage, type OrderPayload } from '@/src/lib/orders';
import { validatePromocode } from '@/src/lib/adminCatalog';
import { sendOrderCreatedToN8n } from '@/src/lib/n8n';

type SavedOrder = {
  id: number | string;
  persisted: boolean;
};

type PreparedOrder = OrderPayload & {
  subtotal: number;
  discountAmount: number;
  promoCode: string | null;
  promoDiscountPercent: number | null;
  total: number;
};

function validatePayload(payload: Partial<OrderPayload>) {
  const required = [payload.name, payload.phone, payload.address, payload.deliveryDate, payload.deliveryWindow];
  if (required.some((value) => !String(value || '').trim())) return 'Заполните все поля доставки';
  if (!Array.isArray(payload.items) || payload.items.length === 0) return 'Корзина пуста';
  return null;
}

async function prepareOrder(payload: OrderPayload): Promise<PreparedOrder> {
  const subtotal = Math.round(payload.items.reduce((sum, item) => {
    const price = Number(item.product?.price || 0);
    const quantity = Number(item.quantity || 0);
    return sum + price * quantity;
  }, 0));

  if (!Number.isFinite(subtotal) || subtotal <= 0) throw new Error('Некорректная сумма заказа');

  const requestedCode = String(payload.promoCode || '').trim().toUpperCase();
  let promoCode: string | null = null;
  let promoDiscountPercent: number | null = null;
  let discountAmount = 0;

  if (requestedCode) {
    if (!process.env.DATABASE_URL && requestedCode === 'BLOOM10') {
      promoCode = 'BLOOM10';
      promoDiscountPercent = 10;
      discountAmount = Math.round(subtotal * 10 / 100);
    } else if (process.env.DATABASE_URL) {
      const promocode = await validatePromocode(requestedCode);
      if (!promocode) throw new Error('Промокод не найден или выключен');
      promoCode = promocode.code;
      promoDiscountPercent = promocode.discountPercent;
      discountAmount = Math.round(subtotal * promocode.discountPercent / 100);
    }
  }

  const total = Math.max(0, subtotal - discountAmount);
  return { ...payload, subtotal, discountAmount, promoCode, promoDiscountPercent, total };
}

async function ensureOrderDiscountSchema(client: Client) {
  await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal_amount INTEGER');
  await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount INTEGER NOT NULL DEFAULT 0');
  await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_code TEXT');
  await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_discount_percent INTEGER');
}

async function saveOrder(payload: PreparedOrder): Promise<SavedOrder> {
  if (!process.env.DATABASE_URL) {
    return { id: `demo-${Date.now()}`, persisted: false };
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await ensureOrderDiscountSchema(client);
    const result = await client.query<{ id: number }>(
      `INSERT INTO orders
        (customer_name, phone, delivery_address, delivery_date, delivery_window,
         subtotal_amount, discount_amount, promo_code, promo_discount_percent,
         total_amount, items, telegram_user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12)
       RETURNING id`,
      [
        payload.name.trim(),
        payload.phone.trim(),
        payload.address.trim(),
        payload.deliveryDate,
        payload.deliveryWindow,
        payload.subtotal,
        payload.discountAmount,
        payload.promoCode,
        payload.promoDiscountPercent,
        payload.total,
        JSON.stringify(payload.items.map((item) => ({
          id: item.product.id,
          name: item.product.name,
          price: item.product.price,
          quantity: item.quantity
        }))),
        payload.telegramUserId || null
      ]
    );
    return { id: result.rows[0].id, persisted: true };
  } finally {
    await client.end();
  }
}

async function sendTelegramMessage(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.ADMIN_CHAT_ID;
  if (!token || !chatId) return false;

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text })
  });

  return response.ok;
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as OrderPayload;
    const error = validatePayload(payload);
    if (error) return NextResponse.json({ error }, { status: 400 });

    const preparedOrder = await prepareOrder(payload);
    const order = await saveOrder(preparedOrder);
    const [adminNotificationSent, automation] = await Promise.all([
      sendTelegramMessage(formatOrderMessage(order.id, preparedOrder)),
      sendOrderCreatedToN8n(order, preparedOrder)
    ]);

    return NextResponse.json({
      ok: true,
      orderId: order.id,
      persisted: order.persisted,
      subtotal: preparedOrder.subtotal,
      discountAmount: preparedOrder.discountAmount,
      promoCode: preparedOrder.promoCode,
      total: preparedOrder.total,
      adminNotificationSent,
      automation,
      message: adminNotificationSent
        ? 'Заказ отправлен администратору Bloom'
        : 'Заказ сохранен, но Telegram-уведомление пока не настроено'
    });
  } catch (error) {
    console.error(error);
    const message = error instanceof Error ? error.message : 'Ошибка оформления заказа';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
