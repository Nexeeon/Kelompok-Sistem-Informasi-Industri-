import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q');

    if (!query) {
      return NextResponse.json({ products: [] });
    }

    const products = db
      .prepare(`
        SELECT id, sku, nama_produk, stok, harga
        FROM products
        WHERE nama_produk LIKE ? OR sku LIKE ?
        LIMIT 10
      `)
      .all(`%${query}%`, `%${query}%`);

    return NextResponse.json({ products });
  } catch (error) {
    console.error('Error searching products:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
