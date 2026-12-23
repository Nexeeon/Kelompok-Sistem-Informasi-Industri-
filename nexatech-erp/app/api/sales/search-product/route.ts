import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q');

    if (!query) {
      return NextResponse.json({ products: [] });
    }

    const { data: products } = await supabaseAdmin
      .from('products')
      .select('id, sku, nama_produk, stok, harga')
      .or(`nama_produk.ilike.%${query}%,sku.ilike.%${query}%`)
      .limit(10);

    return NextResponse.json({ products: products || [] });
  } catch (error) {
    console.error('Error searching products:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
