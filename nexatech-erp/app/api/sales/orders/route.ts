import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireActor } from '@/lib/api-auth';

// GET - Get all sales orders (dengan filter optional & bukti foto gudang)
export async function GET(request: NextRequest) {
  const auth = await requireActor(request, [
    'sales.orders',
    'gudang.bukti_view',
    'dashboard.sales',
    'dashboard.admin',
    'dashboard.manajer',
  ]);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');
    const sales_id = searchParams.get('sales_id');

    let query = supabaseAdmin
      .from('sales_orders')
      .select(`
        id,
        no_pesanan,
        tanggal,
        total_harga,
        status,
        customers (
          id,
          nama_pelanggan,
          telepon,
          email
        ),
        sales_user:users!sales_orders_sales_id_fkey (
          id,
          nama
        ),
        sales_order_items (
          id,
          qty,
          harga_satuan,
          subtotal,
          products (
            id,
            nama_produk,
            sku,
            kategori
          )
        )
      `)
      .order('tanggal', { ascending: false });

    // Filter by status
    if (status) {
      query = query.eq('status', status);
    }

    // Filter by sales ID (hanya jika diminta explicit, Admin/Manajer bisa lihat semua)
    if (sales_id && sales_id !== 'all') {
      query = query.eq('sales_id', parseInt(sales_id, 10));
    }

    const { data: orders, error } = await query.limit(100);

    if (error) {
      console.error('Error fetching sales orders:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil data pesanan' },
        { status: 500 }
      );
    }

    const orderIds = (orders || []).map((o: any) => o.id);
    const proofsByOrder = new Map<number, { pickingProof: any | null; packingProof: any | null }>();

    if (orderIds.length > 0) {
      const { data: proofRows, error: proofErr } = await supabaseAdmin
        .from('order_fulfillment_proofs')
        .select('*')
        .in('sales_order_id', orderIds)
        .eq('is_latest', true)
        .order('created_at', { ascending: false });

      if (!proofErr && proofRows) {
        for (const p of proofRows) {
          const entry = proofsByOrder.get(p.sales_order_id) || {
            pickingProof: null,
            packingProof: null,
          };
          if (p.stage === 'PICKING' && !entry.pickingProof) {
            entry.pickingProof = p;
          }
          if (p.stage === 'PACKING' && !entry.packingProof) {
            entry.packingProof = p;
          }
          proofsByOrder.set(p.sales_order_id, entry);
        }
      }
    }

    // Format response (backward-compatible untuk pesanan lama tanpa bukti foto)
    const formattedOrders = (orders || []).map((order: any) => {
      const proofInfo = proofsByOrder.get(order.id) || {
        pickingProof: null,
        packingProof: null,
      };
      return {
        id: order.id,
        no_pesanan: order.no_pesanan,
        tanggal: order.tanggal,
        total_harga: order.total_harga,
        status: order.status,
        sales_nama: order.sales_user?.nama || '-',
        customer: order.customers
          ? {
              id: order.customers.id,
              nama_pelanggan: order.customers.nama_pelanggan,
              telepon: order.customers.telepon,
              email: order.customers.email,
            }
          : null,
        items:
          order.sales_order_items?.map((item: any) => ({
            id: item.id,
            qty: item.qty,
            harga_satuan: item.harga_satuan,
            subtotal: item.subtotal,
            product: item.products
              ? {
                  id: item.products.id,
                  nama_produk: item.products.nama_produk,
                  sku: item.products.sku,
                  kategori: item.products.kategori,
                }
              : null,
          })) || [],
        pickingProof: proofInfo.pickingProof,
        packingProof: proofInfo.packingProof,
      };
    });

    return NextResponse.json({
      success: true,
      orders: formattedOrders,
    });
  } catch (error) {
    console.error('Error in sales orders API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
