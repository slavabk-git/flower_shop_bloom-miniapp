import { NextResponse } from 'next/server';
import { isAdminRequest } from '@/src/lib/adminGuard';
import { upsertProduct, type ProductInput } from '@/src/lib/adminCatalog';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  try {
    const { id } = await context.params;
    const body = await request.json() as ProductInput;
    const product = await upsertProduct({ ...body, id });
    return NextResponse.json({ ok: true, product });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось сохранить букет';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
