import { NextResponse } from 'next/server';
import { isAdminRequest } from '@/src/lib/adminGuard';
import { getAdminProducts, upsertProduct, type ProductInput } from '@/src/lib/adminCatalog';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  try {
    const products = await getAdminProducts();
    return NextResponse.json({ products });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось загрузить букеты';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  try {
    const body = await request.json() as ProductInput;
    const product = await upsertProduct(body);
    return NextResponse.json({ ok: true, product });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось сохранить букет';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
