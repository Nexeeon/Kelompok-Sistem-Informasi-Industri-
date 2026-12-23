import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function GET() {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      pesananHariIniRes,
      menungguProsesRes,
      siapDikirimRes,
      dibatalkanRes,
      salesOrdersRes,
    ] = await Promise.all([
      supabaseAdmin
        .from('sales_orders')
        .select('*', { count: 'exact', head: true })
        .gte('tanggal', today.toISOString()),
      supabaseAdmin
        .from('sales_orders')
        .select('*', { count: 'exact', head: true })
        .in('status', ['Menunggu Gudang', 'Diproses Gudang']),
      supabaseAdmin
        .from('sales_orders')
        .select('*', { count: 'exact', head: true })
        .in('status', ['Siap Dikirim', 'Selesai']),
      supabaseAdmin
        .from('sales_orders')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'Dibatalkan'),
      supabaseAdmin
        .from('sales_orders')
        .select(`
          id,
          no_pesanan,
          total_harga,
          status,
          tanggal,
          customers (nama_pelanggan),
          sales_order_items (
            products (nama_produk)
          )
        `)
        .order('tanggal', { ascending: false })
        .limit(20),
    ]);

    const salesOrders =
      salesOrdersRes.data?.map((order: any) => ({
        id: order.id,
        no_pesanan: order.no_pesanan,
        nama_pelanggan: order.customers?.nama_pelanggan || '-',
        products:
          order.sales_order_items
            ?.map((item: any) => item.products?.nama_produk)
            .filter(Boolean)
            .join(', ') || '-',
        total_harga: order.total_harga,
        status: order.status,
        tanggal: order.tanggal,
      })) || [];

    return NextResponse.json({
      pesananHariIni: pesananHariIniRes.count || 0,
      menungguProses: menungguProsesRes.count || 0,
      siapDikirim: siapDikirimRes.count || 0,
      dibatalkan: dibatalkanRes.count || 0,
      salesOrders,
    });
  } catch (error) {
    console.error('Error fetching sales dashboard data:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
