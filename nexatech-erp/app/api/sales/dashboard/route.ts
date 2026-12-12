import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Orders today
    const { count: pesananHariIni } = await supabaseAdmin
      .from('sales_orders')
      .select('*', { count: 'exact', head: true })
      .gte('tanggal', today.toISOString());

    // Orders waiting for warehouse
    const { count: menungguProses } = await supabaseAdmin
      .from('sales_orders')
      .select('*', { count: 'exact', head: true })
      .in('status', ['Menunggu Gudang', 'Diproses Gudang']);

    // Orders ready to ship or completed
    const { count: siapDikirim } = await supabaseAdmin
      .from('sales_orders')
      .select('*', { count: 'exact', head: true })
      .in('status', ['Siap Dikirim', 'Selesai']);

    // Cancelled orders
    const { count: dibatalkan } = await supabaseAdmin
      .from('sales_orders')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'Dibatalkan');

    // All sales orders with details
    const { data: salesOrdersData } = await supabaseAdmin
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
      .limit(20);

    // Format sales orders
    const salesOrders = salesOrdersData?.map((order: any) => ({
      id: order.id,
      no_pesanan: order.no_pesanan,
      nama_pelanggan: order.customers?.nama_pelanggan || '-',
      products: order.sales_order_items?.map((item: any) => item.products?.nama_produk).filter(Boolean).join(', ') || '-',
      total_harga: order.total_harga,
      status: order.status,
      tanggal: order.tanggal,
    })) || [];

    return NextResponse.json({
      pesananHariIni: pesananHariIni || 0,
      menungguProses: menungguProses || 0,
      siapDikirim: siapDikirim || 0,
      dibatalkan: dibatalkan || 0,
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
