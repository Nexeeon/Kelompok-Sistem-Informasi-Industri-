import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    // Total penjualan bulan ini
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const { data: salesData } = await supabaseAdmin
      .from('sales_orders')
      .select('total_harga, tanggal, status')
      .order('tanggal', { ascending: false });

    const activeSales = (salesData || []).filter((o) => o.status !== 'Dibatalkan');

    const totalPenjualanBulanIni = activeSales
      .filter((o) => new Date(o.tanggal) >= startOfMonth)
      .reduce((sum, order) => sum + Number(order.total_harga), 0);

    // Total pesanan selesai (Siap Dikirim / Selesai)
    const completedOrders = (salesData || []).filter(
      (o) => o.status === 'Selesai' || o.status === 'Siap Dikirim'
    ).length;

    // Menunggu verifikasi
    const { count: pendingVerification } = await supabaseAdmin
      .from('restock_orders')
      .select('*', { count: 'exact', head: true })
      .eq('status_pembayaran', 'Menunggu');

    // Produk stok kritis
    const { data: products } = await supabaseAdmin
      .from('products')
      .select('stok, stok_minimum');

    const criticalStock = products?.filter((p) => p.stok <= p.stok_minimum).length || 0;

    // Restock orders pending approval dengan join
    const { data: restockOrders } = await supabaseAdmin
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

    const formattedOrders =
      restockOrders?.map((order: any) => ({
        id: order.id,
        no_po: order.no_po,
        nama_supplier: order.suppliers?.nama_supplier || '-',
        nama_produk: order.products?.nama_produk || '-',
        qty: order.qty,
        total_biaya: Number(order.total_biaya || 0),
        status_pembayaran: order.status_pembayaran,
      })) || [];

    // 6-month sales & purchase trend for dashboard chart
    const { data: poData } = await supabaseAdmin
      .from('restock_orders')
      .select('total_biaya, status_pembayaran, created_at');

    const chartMap = new Map<
      string,
      { bulan: string; penjualan: number; pembelian: number }
    >();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
      chartMap.set(key, { bulan: label, penjualan: 0, pembelian: 0 });
    }

    for (const o of activeSales) {
      const d = new Date(o.tanggal);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = chartMap.get(key);
      if (bucket) bucket.penjualan += Number(o.total_harga || 0);
    }

    for (const po of poData || []) {
      if (po.status_pembayaran === 'Ditolak') continue;
      const d = new Date(po.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = chartMap.get(key);
      if (bucket) bucket.pembelian += Number(po.total_biaya || 0);
    }

    return NextResponse.json({
      totalPenjualanBulanIni,
      totalPesananSelesai: completedOrders,
      menungguVerifikasi: pendingVerification || 0,
      produkStokKritis: criticalStock,
      restockOrders: formattedOrders,
      monthlyChart: Array.from(chartMap.values()),
    });
  } catch (error) {
    console.error('Error fetching manajer dashboard data:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
