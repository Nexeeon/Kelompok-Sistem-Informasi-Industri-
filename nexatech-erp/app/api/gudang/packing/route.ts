import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireActor } from '@/lib/api-auth';

// GET - Fetch sales orders for warehouse picking & packing queue with fulfillment proofs
export async function GET(request: NextRequest) {
  const auth = await requireActor(request, [
    'gudang.picking',
    'gudang.packing',
    'gudang.upload_bukti',
    'dashboard.gudang',
  ]);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const statusParam = request.nextUrl.searchParams.get('status');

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
          alamat
        ),
        sales_user:users!sales_orders_sales_id_fkey (
          id,
          nama
        ),
        sales_order_items (
          id,
          product_id,
          qty,
          harga_satuan,
          subtotal,
          products (
            id,
            sku,
            nama_produk,
            kategori,
            stok,
            lokasi_rak
          )
        )
      `)
      .order('tanggal', { ascending: true });

    if (statusParam && statusParam !== 'Semua') {
      if (statusParam === 'Antrean') {
        query = query.in('status', ['Menunggu Gudang', 'Diproses Gudang']);
      } else {
        query = query.eq('status', statusParam);
      }
    } else if (!statusParam) {
      query = query.in('status', ['Menunggu Gudang', 'Diproses Gudang', 'Siap Dikirim', 'Selesai']);
    }

    const { data: orders, error } = await query;

    if (error) {
      console.error('Error fetching packing queue:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil antrean packing' },
        { status: 500 }
      );
    }

    const orderIds = (orders || []).map((o: any) => o.id);
    const proofsByOrder = new Map<
      number,
      { pickingProof: any | null; packingProof: any | null; history: any[] }
    >();

    if (orderIds.length > 0) {
      const { data: proofRows, error: proofErr } = await supabaseAdmin
        .from('order_fulfillment_proofs')
        .select('*')
        .in('sales_order_id', orderIds)
        .order('created_at', { ascending: false });

      if (!proofErr && proofRows) {
        for (const p of proofRows) {
          const entry = proofsByOrder.get(p.sales_order_id) || {
            pickingProof: null,
            packingProof: null,
            history: [],
          };
          entry.history.push(p);
          if (p.is_latest && p.stage === 'PICKING' && !entry.pickingProof) {
            entry.pickingProof = p;
          }
          if (p.is_latest && p.stage === 'PACKING' && !entry.packingProof) {
            entry.packingProof = p;
          }
          proofsByOrder.set(p.sales_order_id, entry);
        }
      }
    }

    const formattedOrders = (orders || []).map((order: any) => {
      const proofInfo = proofsByOrder.get(order.id) || {
        pickingProof: null,
        packingProof: null,
        history: [],
      };
      return {
        id: order.id,
        no_pesanan: order.no_pesanan,
        tanggal: order.tanggal,
        total_harga: Number(order.total_harga),
        status: order.status,
        sales_nama: order.sales_user?.nama || '-',
        customer: order.customers
          ? {
              id: order.customers.id,
              nama_pelanggan: order.customers.nama_pelanggan,
              telepon: order.customers.telepon,
              alamat: order.customers.alamat,
            }
          : null,
        items: (order.sales_order_items || []).map((item: any) => ({
          id: item.id,
          product_id: item.product_id,
          qty: item.qty,
          harga_satuan: Number(item.harga_satuan),
          subtotal: Number(item.subtotal),
          product: item.products
            ? {
                id: item.products.id,
                sku: item.products.sku,
                nama_produk: item.products.nama_produk,
                kategori: item.products.kategori,
                stok: item.products.stok,
                lokasi_rak: item.products.lokasi_rak || '-',
              }
            : null,
        })),
        pickingProof: proofInfo.pickingProof,
        packingProof: proofInfo.packingProof,
        proofHistory: proofInfo.history,
      };
    });

    return NextResponse.json({
      success: true,
      orders: formattedOrders,
    });
  } catch (error) {
    console.error('Error in packing queue GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
