import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireActor } from '@/lib/api-auth';

// GET - List stock adjustments history
export async function GET(request: NextRequest) {
  const auth = await requireActor(request, 'gudang.penyesuaian_stok');
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { data: adjustments, error } = await supabaseAdmin
      .from('stock_adjustments')
      .select(`
        id,
        product_id,
        jenis_penyesuaian,
        qty_sebelum,
        qty_penyesuaian,
        qty_sesudah,
        keterangan,
        user_id,
        created_at,
        products (
          id,
          sku,
          nama_produk,
          kategori,
          lokasi_rak,
          stok
        ),
        users (
          id,
          nama,
          role
        )
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching stock adjustments:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil riwayat penyesuaian stok' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      adjustments: adjustments || [],
    });
  } catch (error) {
    console.error('Error in stock adjustments GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Create a stock adjustment and update physical stock
export async function POST(request: NextRequest) {
  const auth = await requireActor(request, 'gudang.penyesuaian_stok');
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const body = await request.json();
    const {
      product_id,
      jenis_penyesuaian,
      tipe_selisih, // 'tambah' | 'kurang'
      jumlah,
      keterangan,
      user_id,
    } = body;

    const qtyAmount = Number(jumlah);
    if (!product_id || !jenis_penyesuaian || !tipe_selisih || !qtyAmount || qtyAmount <= 0 || !user_id) {
      return NextResponse.json(
        { error: 'Semua field wajib diisi dengan jumlah > 0' },
        { status: 400 }
      );
    }

    // Fetch current product stock
    const { data: product, error: productError } = await supabaseAdmin
      .from('products')
      .select('id, nama_produk, stok')
      .eq('id', Number(product_id))
      .single();

    if (productError || !product) {
      return NextResponse.json(
        { error: 'Produk tidak ditemukan' },
        { status: 404 }
      );
    }

    const qtySebelum = Number(product.stok || 0);
    const delta = tipe_selisih === 'kurang' ? -qtyAmount : qtyAmount;
    const qtySesudah = qtySebelum + delta;

    if (qtySesudah < 0) {
      return NextResponse.json(
        {
          error: `Stok tidak mencukupi untuk dikurangi ${qtyAmount} unit (stok saat ini: ${qtySebelum} unit)`,
        },
        { status: 400 }
      );
    }

    // Insert into stock_adjustments
    const { data: adjustment, error: insertError } = await supabaseAdmin
      .from('stock_adjustments')
      .insert([
        {
          product_id: Number(product_id),
          jenis_penyesuaian,
          qty_sebelum: qtySebelum,
          qty_penyesuaian: delta,
          qty_sesudah: qtySesudah,
          keterangan: keterangan?.trim() || null,
          user_id: Number(user_id),
        },
      ])
      .select(`
        id,
        product_id,
        jenis_penyesuaian,
        qty_sebelum,
        qty_penyesuaian,
        qty_sesudah,
        keterangan,
        user_id,
        created_at,
        products (
          id,
          sku,
          nama_produk,
          kategori,
          lokasi_rak,
          stok
        )
      `)
      .single();

    if (insertError) {
      console.error('Error creating stock adjustment:', insertError);
      return NextResponse.json(
        { error: 'Gagal menyimpan penyesuaian stok: ' + insertError.message },
        { status: 400 }
      );
    }

    // Explicitly set products.stok = qtySesudah (idempotent even if DB trigger also runs)
    const { error: updateError } = await supabaseAdmin
      .from('products')
      .update({ stok: qtySesudah })
      .eq('id', Number(product_id));

    if (updateError) {
      console.error('Error updating product stock after adjustment:', updateError);
    }

    // Record stock log for audit trail
    await supabaseAdmin.from('stock_logs').insert([
      {
        product_id: Number(product_id),
        jenis_transaksi: 'Penyesuaian',
        jumlah: qtyAmount,
        keterangan: `${jenis_penyesuaian} (${delta >= 0 ? '+' : ''}${delta}): ${keterangan || '-'}`,
        user_id: Number(user_id),
      },
    ]);

    return NextResponse.json({
      success: true,
      message: `Stok ${product.nama_produk} berhasil disesuaikan dari ${qtySebelum} menjadi ${qtySesudah} unit`,
      adjustment,
    });
  } catch (error) {
    console.error('Error in stock adjustments POST:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

