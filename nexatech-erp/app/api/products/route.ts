import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET all products atau search products
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search');
    const kritisOnly = searchParams.get('kritis'); // filter stok kritis

    let query = supabaseAdmin.from('products').select('*');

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

    // Normalize harga_jual / harga_beli fallback
    let products = (allProducts || []).map((p: any) => ({
      ...p,
      harga_jual: p.harga_jual ?? p.harga,
      harga_beli: p.harga_beli ?? Math.round(Number(p.harga || 0) * 0.7),
    }));

    if (kritisOnly === 'true') {
      products = products.filter((p: any) => p.stok <= p.stok_minimum);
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
    const {
      sku,
      nama_produk,
      kategori,
      harga,
      harga_beli,
      harga_jual,
      stok,
      stok_minimum,
      lokasi_rak,
    } = body;

    const sellPrice = Number(harga_jual ?? harga ?? 0);
    const buyPrice = Number(harga_beli ?? Math.round(sellPrice * 0.7));

    // Validation
    if (!sku?.trim() || !nama_produk?.trim() || !kategori?.trim() || sellPrice <= 0) {
      return NextResponse.json(
        { error: 'SKU, Nama Produk, Kategori, dan Harga Jual wajib diisi' },
        { status: 400 }
      );
    }

    // Insert product with harga_beli & harga_jual
    let { data: product, error } = await supabaseAdmin
      .from('products')
      .insert([
        {
          sku: sku.trim(),
          nama_produk: nama_produk.trim(),
          kategori: kategori.trim(),
          harga: sellPrice,
          harga_beli: buyPrice,
          harga_jual: sellPrice,
          stok: Number(stok ?? 0),
          stok_minimum: Number(stok_minimum ?? 10),
          lokasi_rak: lokasi_rak?.trim() || null,
        },
      ])
      .select()
      .single();

    // Fallback if harga_beli/harga_jual columns do not exist yet
    if (error && (error.message?.includes('column') || error.code === 'PGRST204')) {
      const fallback = await supabaseAdmin
        .from('products')
        .insert([
          {
            sku: sku.trim(),
            nama_produk: nama_produk.trim(),
            kategori: kategori.trim(),
            harga: sellPrice,
            stok: Number(stok ?? 0),
            stok_minimum: Number(stok_minimum ?? 10),
            lokasi_rak: lokasi_rak?.trim() || null,
          },
        ])
        .select()
        .single();

      product = fallback.data;
      error = fallback.error;
    }

    if (error || !product) {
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
    const {
      id,
      sku,
      nama_produk,
      kategori,
      harga,
      harga_beli,
      harga_jual,
      stok,
      stok_minimum,
      lokasi_rak,
    } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'ID produk harus disertakan' },
        { status: 400 }
      );
    }

    const updateData: Record<string, any> = {};
    if (sku !== undefined) updateData.sku = sku.trim();
    if (nama_produk !== undefined) updateData.nama_produk = nama_produk.trim();
    if (kategori !== undefined) updateData.kategori = kategori.trim();
    if (harga_jual !== undefined) {
      updateData.harga_jual = Number(harga_jual);
      updateData.harga = Number(harga_jual);
    } else if (harga !== undefined) {
      updateData.harga = Number(harga);
      updateData.harga_jual = Number(harga);
    }
    if (harga_beli !== undefined) updateData.harga_beli = Number(harga_beli);
    if (stok !== undefined) updateData.stok = Number(stok);
    if (stok_minimum !== undefined) updateData.stok_minimum = Number(stok_minimum);
    if (lokasi_rak !== undefined) updateData.lokasi_rak = lokasi_rak?.trim() || null;

    let { data: product, error } = await supabaseAdmin
      .from('products')
      .update(updateData)
      .eq('id', Number(id))
      .select()
      .single();

    if (error && (error.message?.includes('column') || error.code === 'PGRST204')) {
      const { harga_beli: _hb, harga_jual: _hj, ...baseUpdate } = updateData;
      const fallback = await supabaseAdmin
        .from('products')
        .update(baseUpdate)
        .eq('id', Number(id))
        .select()
        .single();

      product = fallback.data;
      error = fallback.error;
    }

    if (error || !product) {
      console.error('Error updating product:', error);
      return NextResponse.json(
        { error: 'Gagal update produk: ' + (error?.message || '') },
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
      .eq('id', Number(id));

    if (error) {
      console.error('Error deleting product:', error);
      return NextResponse.json(
        { error: 'Gagal menghapus produk (mungkin masih digunakan pada data transaksi)' },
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
