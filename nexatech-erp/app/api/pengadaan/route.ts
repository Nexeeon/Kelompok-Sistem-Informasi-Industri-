import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, recordAuditLog, requireActor } from '@/lib/api-auth';

// GET all restock orders atau filter berdasarkan status
export async function GET(request: NextRequest) {
  const auth = await requireActor(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const searchParams = request.nextUrl.searchParams;
    const statusPembayaran = searchParams.get('status_pembayaran');
    const statusPengiriman = searchParams.get('status_pengiriman');

    let query = supabaseAdmin
      .from('restock_orders')
      .select(`
        *,
        products (id, sku, nama_produk, kategori, harga, harga_beli),
        suppliers (id, nama_supplier, kontak, alamat),
        requested_user:users!restock_orders_requested_by_fkey (id, nama, role),
        approved_user:users!restock_orders_approved_by_fkey (id, nama, role)
      `);

    if (statusPembayaran) {
      query = query.eq('status_pembayaran', statusPembayaran);
    }

    if (statusPengiriman) {
      query = query.eq('status_pengiriman', statusPengiriman);
    }

    const { data: rawOrders, error } = await query
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('Error fetching restock orders:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil data pengadaan' },
        { status: 500 }
      );
    }

    // Include both nested objects and flat convenience fields for backwards compatibility
    const invoiceIds = (rawOrders || [])
      .map((o: any) => o.latest_invoice_id)
      .filter((id: any) => Boolean(id));

    const invoiceMap = new Map<number, { id: number; invoice_number: string; status: string }>();
    if (invoiceIds.length > 0) {
      const { data: invRows } = await supabaseAdmin
        .from('invoices')
        .select('id, invoice_number, status')
        .in('id', invoiceIds);
      for (const inv of invRows || []) {
        invoiceMap.set(inv.id, inv);
      }
    }

    const orderIds = (rawOrders || []).map((o: any) => o.id).filter(Boolean);
    const proofMap = new Map<number, any>();
    if (orderIds.length > 0) {
      const { data: proofRows, error: proofErr } = await supabaseAdmin
        .from('receiving_proofs')
        .select('*')
        .in('restock_order_id', orderIds)
        .order('created_at', { ascending: false });

      if (!proofErr && proofRows) {
        for (const p of proofRows) {
          if (!proofMap.has(p.restock_order_id)) {
            proofMap.set(p.restock_order_id, p);
          }
        }
      }
    }

    const orders = (rawOrders || []).map((o: any) => ({
      ...o,
      total_biaya: Number(o.total_biaya || 0),
      harga_beli: o.qty > 0 ? Math.round(Number(o.total_biaya || 0) / o.qty) : 0,
      nama_produk: o.products?.nama_produk || '-',
      nama_supplier: o.suppliers?.nama_supplier || '-',
      latest_invoice: o.latest_invoice_id ? invoiceMap.get(o.latest_invoice_id) || null : null,
      receiving_proof: proofMap.get(o.id) || null,
    }));

    return NextResponse.json({ success: true, orders });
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
  const auth = await requireActor(request, 'admin.pengadaan');
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const body = await request.json();
    const {
      no_po,
      product_id,
      supplier_id,
      qty,
      harga_beli,
      total_biaya,
      tanggal,
      requested_by,
      restock_request_id,
    } = body;

    const parsedQty = Number(qty);
    const parsedTotal =
      total_biaya !== undefined && Number(total_biaya) > 0
        ? Number(total_biaya)
        : parsedQty * Number(harga_beli || 0);

    if (!product_id || !supplier_id || !parsedQty || parsedQty <= 0 || !parsedTotal || parsedTotal <= 0 || !requested_by) {
      return NextResponse.json(
        { error: 'Pemasok, produk, jumlah (> 0), dan harga/total biaya wajib diisi' },
        { status: 400 }
      );
    }

    // Auto-generate No. PO if not provided
    let finalNoPo = no_po?.trim();
    if (!finalNoPo) {
      const now = tanggal ? new Date(tanggal) : new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const prefix = `PO-${year}${month}-`;

      const { data: lastPo } = await supabaseAdmin
        .from('restock_orders')
        .select('no_po')
        .like('no_po', `${prefix}%`)
        .order('no_po', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (lastPo?.no_po) {
        const lastSeq = parseInt(lastPo.no_po.split('-')[2] || '0', 10) || 0;
        finalNoPo = `${prefix}${String(lastSeq + 1).padStart(3, '0')}`;
      } else {
        finalNoPo = `${prefix}001`;
      }
    }

    const insertPayload: Record<string, any> = {
      no_po: finalNoPo,
      product_id: Number(product_id),
      supplier_id: Number(supplier_id),
      qty: parsedQty,
      total_biaya: parsedTotal,
      status_pembayaran: 'Menunggu',
      status_pengiriman: 'Menunggu Pembayaran',
      requested_by: Number(requested_by || auth.actor.id),
      ...(restock_request_id ? { restock_request_id: Number(restock_request_id) } : {}),
    };

    if (tanggal) {
      insertPayload.created_at = new Date(tanggal).toISOString();
    }

    let { data: order, error } = await supabaseAdmin
      .from('restock_orders')
      .insert([insertPayload])
      .select(`
        *,
        products (id, sku, nama_produk),
        suppliers (id, nama_supplier)
      `)
      .single();

    if (error && (error.message?.includes('restock_request_id') || error.code === '42703')) {
      delete insertPayload.restock_request_id;
      const fb = await supabaseAdmin
        .from('restock_orders')
        .insert([insertPayload])
        .select(`
          *,
          products (id, sku, nama_produk),
          suppliers (id, nama_supplier)
        `)
        .single();
      order = fb.data;
      error = fb.error;
    }

    if (error || !order) {
      console.error('Error creating restock order:', error);
      return NextResponse.json(
        { error: 'Gagal membuat PO. No. PO mungkin sudah ada.' },
        { status: 400 }
      );
    }

    // If linked to a restock request from Gudang, mark it as Diproses
    if (restock_request_id) {
      await supabaseAdmin
        .from('restock_requests')
        .update({
          status: 'Diproses',
          updated_at: new Date().toISOString(),
        })
        .eq('id', Number(restock_request_id));
    }

    await recordAuditLog({
      actorId: auth.actor.id,
      actorName: auth.actor.nama,
      actorRole: auth.actor.role,
      action: 'PO_CREATED',
      entityType: 'restock_order',
      entityId: order.id,
      metadata: {
        no_po: finalNoPo,
        total_biaya: parsedTotal,
        restock_request_id: restock_request_id || null,
      },
    });

    await createAppNotifications([
      {
        targetRole: 'manajer',
        title: `PO Baru Menunggu Otorisasi: ${finalNoPo}`,
        message: `${auth.actor.nama} membuat PO ${finalNoPo} senilai Rp ${parsedTotal.toLocaleString('id-ID')}. Menunggu otorisasi & penerbitan invoice.`,
        referenceType: 'restock_order',
        referenceId: order.id,
      },
    ]);

    return NextResponse.json({
      success: true,
      message: `Purchase Order ${finalNoPo} berhasil dibuat`,
      order,
    });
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
  const auth = await requireActor(request, ['admin.pengadaan', 'approval.restock']);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const body = await request.json();
    const { id, status_pembayaran, status_pengiriman, approved_by } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'ID restock order harus disertakan' },
        { status: 400 }
      );
    }

    const updateData: Record<string, any> = {};
    if (status_pembayaran !== undefined) updateData.status_pembayaran = status_pembayaran;
    if (status_pengiriman !== undefined) updateData.status_pengiriman = status_pengiriman;
    if (approved_by !== undefined) updateData.approved_by = approved_by;

    const { data: order, error } = await supabaseAdmin
      .from('restock_orders')
      .update(updateData)
      .eq('id', Number(id))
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
  const auth = await requireActor(request, 'admin.pengadaan');
  if ('errorResponse' in auth) return auth.errorResponse;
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
      .eq('id', Number(id));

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
