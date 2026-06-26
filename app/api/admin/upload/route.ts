import crypto from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';
import { isAdminRequest } from '@/src/lib/adminGuard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_IMAGE_SIZE = 6 * 1024 * 1024;
const allowedTypes = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp']
]);

export async function POST(request: Request) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Выберите файл изображения' }, { status: 400 });
    }

    const type = file.type.toLowerCase();
    const extension = allowedTypes.get(type);
    if (!extension) {
      return NextResponse.json({ error: 'Поддерживаются только JPG, PNG или WebP' }, { status: 400 });
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json({ error: 'Фото должно быть не больше 6 МБ' }, { status: 400 });
    }

    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'products');
    await mkdir(uploadsDir, { recursive: true });

    const fileName = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const targetPath = path.join(uploadsDir, fileName);
    const bytes = Buffer.from(await file.arrayBuffer());
    await writeFile(targetPath, bytes);

    return NextResponse.json({ ok: true, url: `/uploads/products/${fileName}` });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось загрузить фото';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
