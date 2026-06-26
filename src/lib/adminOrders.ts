import { withDb } from '@/src/lib/db';
import { isOrderStatus, type OrderStatus } from '@/src/lib/orderStatus';

export type AdminOrderItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
};

export type AdminOrder = {
  id: number;
  customerName: string;
  phone: string;
  deliveryAddress: string;
  deliveryDate: string;
  deliveryWindow: string;
  subtotalAmount: number | null;
  discountAmount: number;
  promoCode: string | null;
  promoDiscountPercent: number | null;
  totalAmount: number;
  status: OrderStatus;
  items: AdminOrderItem[];
  telegramUserId: string | null;
  createdAt: string;
  updatedAt: string | null;
};


function normalizeStatus(value: string): OrderStatus {
  return isOrderStatus(value) ? value : 'new';
}

function mapOrder(row: Record<string, unknown>): AdminOrder {
  return {
    id: Number(row.id),
    customerName: String(row.customer_name || ''),
    phone: String(row.phone || ''),
    deliveryAddress: String(row.delivery_address || ''),
    deliveryDate: String(row.delivery_date || ''),
    deliveryWindow: String(row.delivery_window || ''),
    subtotalAmount: row.subtotal_amount == null ? null : Number(row.subtotal_amount),
    discountAmount: Number(row.discount_amount || 0),
    promoCode: row.promo_code ? String(row.promo_code) : null,
    promoDiscountPercent: row.promo_discount_percent == null ? null : Number(row.promo_discount_percent),
    totalAmount: Number(row.total_amount || 0),
    status: normalizeStatus(String(row.status || 'new')),
    items: Array.isArray(row.items) ? row.items as AdminOrderItem[] : [],
    telegramUserId: row.telegram_user_id ? String(row.telegram_user_id) : null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at || ''),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at ? String(row.updated_at) : null
  };
}

export async function ensureOrdersAdminSchema() {
  await withDb(async (client) => {
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'new'");
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal_amount INTEGER');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount INTEGER NOT NULL DEFAULT 0');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_code TEXT');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_discount_percent INTEGER');
    await client.query('CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC)');
  });
}

export async function getAdminOrders() {
  await ensureOrdersAdminSchema();
  return withDb(async (client) => {
    const result = await client.query(
      `SELECT id, customer_name, phone, delivery_address, delivery_date::text, delivery_window,
              subtotal_amount, discount_amount, promo_code, promo_discount_percent,
              total_amount, status, items, telegram_user_id, created_at, updated_at
       FROM orders
       ORDER BY created_at DESC
       LIMIT 200`
    );
    return result.rows.map(mapOrder);
  });
}

export async function updateOrderStatus(id: number, status: OrderStatus) {
  await ensureOrdersAdminSchema();
  return withDb(async (client) => {
    const result = await client.query(
      `UPDATE orders
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, customer_name, phone, delivery_address, delivery_date::text, delivery_window,
                 subtotal_amount, discount_amount, promo_code, promo_discount_percent,
              total_amount, status, items, telegram_user_id, created_at, updated_at`,
      [status, id]
    );

    if (result.rowCount === 0) return null;
    return mapOrder(result.rows[0]);
  });
}
