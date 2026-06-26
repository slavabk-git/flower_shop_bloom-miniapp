import type { CartItem, CheckoutForm } from '@/src/types/shop';

export type OrderPayload = CheckoutForm & {
  items: CartItem[];
  subtotal?: number;
  discountAmount?: number;
  promoCode?: string | null;
  promoDiscountPercent?: number | null;
  total: number;
  telegramUserId?: string | null;
};

export function formatMoney(value: number) {
  return new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
}

export function formatOrderMessage(orderId: string | number, payload: OrderPayload) {
  const items = payload.items
    .map((item) => `• ${item.product.name} × ${item.quantity} — ${formatMoney(item.product.price * item.quantity)}`)
    .join('\n');

  const subtotal = Number(payload.subtotal || payload.total || 0);
  const discountAmount = Number(payload.discountAmount || 0);
  const promoCode = String(payload.promoCode || '').trim();
  const discountLines = discountAmount > 0 && promoCode
    ? [`Сумма до скидки: ${formatMoney(subtotal)}`, `Промокод: ${promoCode} −${formatMoney(discountAmount)}`]
    : [];

  return [
    `Новый заказ Bloom #${orderId}`,
    '',
    `Клиент: ${payload.name}`,
    `Телефон: ${payload.phone}`,
    `Адрес: ${payload.address}`,
    `Дата: ${payload.deliveryDate}`,
    `Интервал: ${payload.deliveryWindow}`,
    '',
    items,
    '',
    ...discountLines,
    `Итого: ${formatMoney(payload.total)}`
  ].join('\n');
}
