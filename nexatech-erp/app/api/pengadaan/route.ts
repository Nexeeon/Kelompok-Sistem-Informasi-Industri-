import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// GET all restock orders atau filter berdasarkan status
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const statusPembayaran = searchParams.get('status_pembayaran');
    const statusPengiriman = searchParams.get('status_pengiriman');

    let query = supabaseAdmin
      .from('restock_orders')
      .select(`
        *,
        products (id, sku, nama_produk, kategori),
        suppliers (id, nama_supplier, kontak),
        requested_user:users!restock_orders_requested_by_fkey (id, nama, role),
        approved_user:users!restock_orders_approved_by_fkey (id, nama, role)
      `);

    // Filter by status pembayaran
    if (statusPembayaran) {
      query = query.eq('status_pembayaran', statusPembayaran);
    }

    // Filter by status pengiriman
    if (statusPengiriman) {
      query = query.eq('status_pengiriman', statusPengiriman);
    }

    const { data: orders, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching restock orders:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil data pengadaan' },
        { status: 500 }
      );
    }

    return NextResponse.json({ orders });
  } catch (error) {
    console.error('Error in pengadaan API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Create new restock order (PO)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      no_po, 
      product_id, 
      supplier_id, 
      qty, 
      total_biaya, 
      requested_by 
    } = body;

    // Validation
    if (!no_po || !product_id || !supplier_id || !qty || !total_biaya || !requested_by) {
      return NextResponse.json(
        { error: 'Field wajib tidak lengkap' },
        { status: 400 }
      );
    }

    // Insert restock order
    const { data: order, error } = await supabaseAdmin
      .from('restock_orders')
      .insert([
        {
          no_po,
          product_id,
          supplier_id,
          qty,
          total_biaya,
          status_pembayaran: 'Menunggu',
          status_pengiriman: 'Menunggu Pembayaran',
          requested_by,
        },
      ])
      .select(`
        *,
        products (nama_produk),
        suppliers (nama_supplier)
      `)
      .single();

    if (error) {
      console.error('Error creating restock order:', error);
      return NextResponse.json(
        { error: 'Gagal membuat PO. No. PO mungkin sudah ada.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error('Error in create restock order:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Update restock order status
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, status_pembayaran, status_pengiriman, approved_by } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'ID restock order harus disertakan' },
        { status: 400 }
      );
    }

    const updateData: any = {};
    if (status_pembayaran !== undefined) updateData.status_pembayaran = status_pembayaran;
    if (status_pengiriman !== undefined) updateData.status_pengiriman = status_pengiriman;
    if (approved_by !== undefined) updateData.approved_by = approved_by;

    const { data: order, error } = await supabaseAdmin
      .from('restock_orders')
      .update(updateData)
      .eq('id', id)
      .select(`
        *,
        products (nama_produk),
        suppliers (nama_supplier)
      `)
      .single();

    if (error) {
      console.error('Error updating restock order:', error);
      return NextResponse.json(
        { error: 'Gagal update status PO' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error('Error in update restock order:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE - Delete restock order
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'ID restock order harus disertakan' },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from('restock_orders')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting restock order:', error);
      return NextResponse.json(
        { error: 'Gagal menghapus PO' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, message: 'PO berhasil dihapus' });
  } catch (error) {
    console.error('Error in delete restock order:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
