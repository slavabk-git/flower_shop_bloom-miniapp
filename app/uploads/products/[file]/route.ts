import { readFile } from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ file: string }>;
};

const contentTypes: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

export async function GET(_request: Request, context: RouteContext) {
  const { file } = await context.params;
  const safeName = path.basename(file || '');
  const extension = path.extname(safeName).toLowerCase();
  const contentType = contentTypes[extension];

  if (!safeName || safeName !== file || !contentType) {
    return NextResponse.json({ error: 'Файл не найден' }, { status: 404 });
  }

  try {
    const filePath = path.join(process.cwd(), 'public', 'uploads', 'products', safeName);
    const image = await readFile(filePath);
    return new NextResponse(image, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable'
      }
    });
  } catch {
    return NextResponse.json({ error: 'Файл не найден' }, { status: 404 });
  }
}
