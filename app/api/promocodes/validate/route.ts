import { NextResponse } from 'next/server';
import { validatePromocode } from '@/src/lib/adminCatalog';

export const dynamic = 'force-dynamic';

function discountResponse(code: string, discountPercent: number, subtotal: number) {
  const discountAmount = Math.round(subtotal * discountPercent / 100);
  return NextResponse.json({
    ok: true,
    code,
    discountPercent,
    discountAmount,
    total: Math.max(0, subtotal - discountAmount)
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null) as { code?: string; subtotal?: number } | null;
    const code = String(body?.code || '').trim().toUpperCase();
    const subtotal = Math.round(Number(body?.subtotal || 0));
    if (!code) return NextResponse.json({ error: 'Введите промокод' }, { status: 400 });
    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return NextResponse.json({ error: 'Корзина пуста' }, { status: 400 });
    }

    if (!process.env.DATABASE_URL && code === 'BLOOM10') {
      return discountResponse('BLOOM10', 10, subtotal);
    }

    const promocode = await validatePromocode(code);
    if (!promocode) return NextResponse.json({ error: 'Промокод не найден или выключен' }, { status: 404 });

    return discountResponse(promocode.code, promocode.discountPercent, subtotal);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Не удалось проверить промокод' }, { status: 500 });
  }
}
