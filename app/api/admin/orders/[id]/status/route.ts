import { NextResponse } from 'next/server';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/src/lib/adminAuth';
import { isOrderStatus } from '@/src/lib/orderStatus';
import { updateOrderStatus } from '@/src/lib/adminOrders';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const cookie = request.headers.get('cookie') || '';
  const session = cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ADMIN_COOKIE_NAME}=`))
    ?.split('=')[1];

  if (!verifyAdminSessionToken(session)) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  }

  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: 'Некорректный заказ' }, { status: 400 });
  }

  const body = await request.json().catch(() => null) as { status?: string } | null;
  const status = String(body?.status || '');
  if (!isOrderStatus(status)) {
    return NextResponse.json({ error: 'Некорректный статус' }, { status: 400 });
  }

  const order = await updateOrderStatus(orderId, status);
  if (!order) return NextResponse.json({ error: 'Заказ не найден' }, { status: 404 });

  return NextResponse.json({ ok: true, order });
}
