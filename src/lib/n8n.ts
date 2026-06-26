import type { OrderPayload } from '@/src/lib/orders';

type SavedOrderInfo = {
  id: number | string;
  persisted: boolean;
};

export type N8nDeliveryResult = {
  enabled: boolean;
  sent: boolean;
  status?: number;
  error?: string;
};

export async function sendOrderCreatedToN8n(order: SavedOrderInfo, payload: OrderPayload): Promise<N8nDeliveryResult> {
  const webhookUrl = process.env.N8N_ORDER_WEBHOOK_URL;
  if (!webhookUrl) return { enabled: false, sent: false };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (process.env.N8N_WEBHOOK_SECRET) {
      headers['X-Bloom-Webhook-Secret'] = process.env.N8N_WEBHOOK_SECRET;
    }

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        event: 'order.created',
        source: 'bloom-miniapp',
        sentAt: new Date().toISOString(),
        order: {
          id: order.id,
          persisted: order.persisted,
          customer: {
            name: payload.name,
            phone: payload.phone,
            telegramUserId: payload.telegramUserId || null
          },
          delivery: {
            address: payload.address,
            date: payload.deliveryDate,
            window: payload.deliveryWindow
          },
          items: payload.items.map((item) => ({
            id: item.product.id,
            name: item.product.name,
            price: item.product.price,
            quantity: item.quantity,
            total: item.product.price * item.quantity
          })),
          money: {
            subtotal: payload.subtotal || payload.total,
            discountAmount: payload.discountAmount || 0,
            promoCode: payload.promoCode || null,
            promoDiscountPercent: payload.promoDiscountPercent || null,
            total: payload.total
          }
        }
      })
    });

    return { enabled: true, sent: response.ok, status: response.status };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'n8n webhook error';
    console.error('n8n order webhook failed:', message);
    return { enabled: true, sent: false, error: message };
  } finally {
    clearTimeout(timeout);
  }
}
