import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    // Total penjualan bulan ini
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const { data: salesData, error: salesError } = await supabaseAdmin
      .from('sales_orders')
      .select('total_harga')
      .gte('tanggal', startOfMonth.toISOString())
      .in('status', ['Selesai', 'Siap Dikirim', 'Diproses Gudang', 'Menunggu Gudang']);

    const totalPenjualanBulanIni = salesData?.reduce((sum, order) => sum + Number(order.total_harga), 0) || 0;

    // Total pesanan selesai
    const { count: completedOrders, error: completedError } = await supabaseAdmin
      .from('sales_orders')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'Selesai');

    // Menunggu verifikasi
    const { count: pendingVerification, error: pendingError } = await supabaseAdmin
      .from('restock_orders')
      .select('*', { count: 'exact', head: true })
      .eq('status_pembayaran', 'Menunggu');

    // Produk stok kritis - menggunakan raw SQL untuk comparison
    const { data: criticalStockData, error: criticalError } = await supabaseAdmin
      .rpc('get_critical_stock_count');

    // Jika RPC belum ada, fallback ke query biasa
    let criticalStock = 0;
    if (criticalError) {
      const { data: products } = await supabaseAdmin
        .from('products')
        .select('stok, stok_minimum');
      
      criticalStock = products?.filter(p => p.stok <= p.stok_minimum).length || 0;
    } else {
      criticalStock = criticalStockData || 0;
    }

    // Restock orders pending approval dengan join
    const { data: restockOrders, error: restockError } = await supabaseAdmin
      .from('restock_orders')
      .select(`
        id,
        no_po,
        qty,
        total_biaya,
        status_pembayaran,
        suppliers (nama_supplier),
        products (nama_produk)
      `)
      .eq('status_pembayaran', 'Menunggu')
      .order('created_at', { ascending: true });

    // Format data untuk response
    const formattedOrders = restockOrders?.map((order: any) => ({
      id: order.id,
      no_po: order.no_po,
      nama_supplier: order.suppliers?.nama_supplier || '-',
      nama_produk: order.products?.nama_produk || '-',
      qty: order.qty,
      total_biaya: order.total_biaya,
      status_pembayaran: order.status_pembayaran,
    })) || [];

    return NextResponse.json({
      totalPenjualanBulanIni,
      totalPesananSelesai: completedOrders || 0,
      menungguVerifikasi: pendingVerification || 0,
      produkStokKritis: criticalStock,
      restockOrders: formattedOrders,
    });
  } catch (error) {
    console.error('Error fetching manajer dashboard data:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
