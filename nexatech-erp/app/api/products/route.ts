import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// GET all products atau search products
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search');
    const kritisOnly = searchParams.get('kritis'); // filter stok kritis

    let query = supabaseAdmin
      .from('products')
      .select('*');

    // Filter search
    if (search) {
      query = query.or(`nama_produk.ilike.%${search}%,sku.ilike.%${search}%`);
    }

    const { data: allProducts, error } = await query.order('id', { ascending: true });

    if (error) {
      console.error('Error fetching products:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil data produk' },
        { status: 500 }
      );
    }

    // Filter stok kritis client-side if needed
    let products = allProducts;
    if (kritisOnly === 'true') {
      products = allProducts?.filter(p => p.stok <= p.stok_minimum) || [];
    }

    return NextResponse.json({ products });
  } catch (error) {
    console.error('Error in products API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Create new product
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sku, nama_produk, kategori, harga, stok, stok_minimum, lokasi_rak } = body;

    // Validation
    if (!sku || !nama_produk || !kategori || !harga) {
      return NextResponse.json(
        { error: 'Field wajib tidak lengkap' },
        { status: 400 }
      );
    }

    // Insert product
    const { data: product, error } = await supabaseAdmin
      .from('products')
      .insert([
        {
          sku,
          nama_produk,
          kategori,
          harga,
          stok: stok || 0,
          stok_minimum: stok_minimum || 10,
          lokasi_rak: lokasi_rak || null,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error('Error creating product:', error);
      return NextResponse.json(
        { error: 'Gagal membuat produk. SKU mungkin sudah ada.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, product });
  } catch (error) {
    console.error('Error in create product:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Update product
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, sku, nama_produk, kategori, harga, stok, stok_minimum, lokasi_rak } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'ID produk harus disertakan' },
        { status: 400 }
      );
    }

    const updateData: any = {};
    if (sku !== undefined) updateData.sku = sku;
    if (nama_produk !== undefined) updateData.nama_produk = nama_produk;
    if (kategori !== undefined) updateData.kategori = kategori;
    if (harga !== undefined) updateData.harga = harga;
    if (stok !== undefined) updateData.stok = stok;
    if (stok_minimum !== undefined) updateData.stok_minimum = stok_minimum;
    if (lokasi_rak !== undefined) updateData.lokasi_rak = lokasi_rak;

    const { data: product, error } = await supabaseAdmin
      .from('products')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating product:', error);
      return NextResponse.json(
        { error: 'Gagal update produk' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, product });
  } catch (error) {
    console.error('Error in update product:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE - Delete product
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'ID produk harus disertakan' },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from('products')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting product:', error);
      return NextResponse.json(
        { error: 'Gagal menghapus produk' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, message: 'Produk berhasil dihapus' });
  } catch (error) {
    console.error('Error in delete product:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
