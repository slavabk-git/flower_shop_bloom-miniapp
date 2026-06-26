import { NextResponse } from 'next/server';
import { isAdminRequest } from '@/src/lib/adminGuard';
import { upsertPromocode, type PromocodeInput } from '@/src/lib/adminCatalog';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  try {
    const { id } = await context.params;
    const promoId = Number(id);
    if (!Number.isInteger(promoId) || promoId <= 0) {
      return NextResponse.json({ error: 'Некорректный промокод' }, { status: 400 });
    }
    const body = await request.json() as PromocodeInput;
    const promocode = await upsertPromocode({ ...body, id: promoId });
    return NextResponse.json({ ok: true, promocode });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось сохранить промокод';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
