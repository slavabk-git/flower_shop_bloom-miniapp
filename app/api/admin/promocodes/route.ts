import { NextResponse } from 'next/server';
import { isAdminRequest } from '@/src/lib/adminGuard';
import { getAdminPromocodes, upsertPromocode, type PromocodeInput } from '@/src/lib/adminCatalog';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  try {
    const promocodes = await getAdminPromocodes();
    return NextResponse.json({ promocodes });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось загрузить промокоды';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  try {
    const body = await request.json() as PromocodeInput;
    const promocode = await upsertPromocode(body);
    return NextResponse.json({ ok: true, promocode });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось сохранить промокод';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
