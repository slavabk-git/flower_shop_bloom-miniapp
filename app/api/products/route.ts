import { NextResponse } from 'next/server';
import { products as fallbackProducts } from '@/src/data/products';
import { getPublicProducts } from '@/src/lib/adminCatalog';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const products = await getPublicProducts();
    return NextResponse.json({ products });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ products: fallbackProducts.filter((product) => product.active !== false), fallback: true });
  }
}
