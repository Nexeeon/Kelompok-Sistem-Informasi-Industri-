import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, requireActor } from '@/lib/api-auth';

// GET - List all restock requests
export async function GET(request: NextRequest) {
  const auth = await requireActor(request, [
    'gudang.restock_request',
    'admin.pengadaan',
    'approval.restock',
  ]);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const status = request.nextUrl.searchParams.get('status');

    let query = supabaseAdmin
      .from('restock_requests')
      .select(`
        id,
        product_id,
        qty_requested,
        alasan,
        status,
        requested_by,
        created_at,
        updated_at,
        products (
          id,
          sku,
          nama_produk,
          kategori,
          stok,
          stok_minimum,
          harga,
          harga_beli
        ),
        users!restock_requests_requested_by_fkey (
          id,
          nama,
          role
        )
      `)
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data: requests, error } = await query;

    if (error) {
      console.error('Error fetching restock requests:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil data permintaan restock' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      requests: requests || [],
    });
  } catch (error) {
    console.error('Error in restock requests GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Create a new restock request from Gudang
export async function POST(request: NextRequest) {
  const auth = await requireActor(request, 'gudang.restock_request');
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const body = await request.json();
    const { product_id, qty_requested, alasan, prioritas, requested_by } = body;

    if (!product_id || !qty_requested || Number(qty_requested) <= 0 || !requested_by) {
      return NextResponse.json(
        { error: 'Produk, jumlah permintaan (> 0), dan user wajib diisi' },
        { status: 400 }
      );
    }

    const formattedAlasan = prioritas
      ? `[Prioritas: ${prioritas}] ${alasan ? alasan.trim() : '-'}`
      : (alasan?.trim() || null);

    const { data: created, error } = await supabaseAdmin
      .from('restock_requests')
      .insert([
        {
          product_id: Number(product_id),
          qty_requested: Number(qty_requested),
          alasan: formattedAlasan,
          status: 'Pending',
          requested_by: Number(requested_by),
        },
      ])
      .select(`
        id,
        product_id,
        qty_requested,
        alasan,
        status,
        requested_by,
        created_at,
        products (
          id,
          sku,
          nama_produk,
          kategori,
          stok,
          stok_minimum
        )
      `)
      .single();

    if (error) {
      console.error('Error creating restock request:', error);
      return NextResponse.json(
        { error: 'Gagal menyimpan permintaan restock: ' + error.message },
        { status: 400 }
      );
    }

    await createAppNotifications([
      {
        targetRole: 'admin',
        title: 'Permintaan Restock Baru dari Gudang',
        message: `${auth.actor.nama} mengajukan restock ${(created as any).products?.nama_produk || 'produk'} (${qty_requested} unit).`,
        referenceType: 'restock_request',
        referenceId: created.id,
      },
    ]);

    return NextResponse.json({
      success: true,
      message: 'Permintaan restock berhasil dikirim ke Admin',
      request: created,
    });
  } catch (error) {
    console.error('Error in restock requests POST:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Update restock request status (e.g., by Admin)
export async function PUT(request: NextRequest) {
  const auth = await requireActor(request, ['admin.pengadaan', 'approval.restock']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    const { id, status } = body;

    if (!id || !status) {
      return NextResponse.json(
        { error: 'ID dan status wajib diisi' },
        { status: 400 }
      );
    }

    const allowedStatuses = ['Pending', 'Diproses', 'SIAP_DITERIMA_GUDANG', 'Selesai', 'Ditolak'];
    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { error: 'Status tidak valid' },
        { status: 400 }
      );
    }

    const { data: updated, error } = await supabaseAdmin
      .from('restock_requests')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', Number(id))
      .select()
      .single();

    if (error) {
      console.error('Error updating restock request:', error);
      return NextResponse.json(
        { error: 'Gagal memperbarui status permintaan restock' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      request: updated,
    });
  } catch (error) {
    console.error('Error in restock requests PUT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

