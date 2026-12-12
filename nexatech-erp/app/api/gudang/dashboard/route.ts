import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    // Orders waiting for packing
    const { count: antreanPacking } = await supabaseAdmin
      .from('sales_orders')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'Menunggu Gudang');

    // Incoming restocks (paid, ready to verify)
    const { count: kedatanganBarang } = await supabaseAdmin
      .from('restock_orders')
      .select('*', { count: 'exact', head: true })
      .eq('status_pembayaran', 'Lunas')
      .eq('status_pengiriman', 'Dikirim');

    // Critical stock products - using filter
    const { data: allProducts } = await supabaseAdmin
      .from('products')
      .select('stok, stok_minimum');

    const stokKritis = allProducts?.filter(p => p.stok <= p.stok_minimum).length || 0;

    // Total units in warehouse
    const { data: products } = await supabaseAdmin
      .from('products')
      .select('stok');

    const totalUnitGudang = products?.reduce((sum, p) => sum + (p.stok || 0), 0) || 0;

    // Packing orders with product details
    const { data: packingOrdersData } = await supabaseAdmin
      .from('sales_orders')
      .select(`
        id,
        no_pesanan,
        tanggal,
        sales_order_items (
          qty,
          products (nama_produk, lokasi_rak)
        )
      `)
      .eq('status', 'Menunggu Gudang')
      .order('tanggal', { ascending: true });

    const packingOrders = packingOrdersData?.flatMap((order: any) =>
      order.sales_order_items?.map((item: any) => ({
        id: order.id,
        no_pesanan: order.no_pesanan,
        nama_produk: item.products?.nama_produk || '-',
        lokasi_rak: item.products?.lokasi_rak || '-',
        qty: item.qty,
      })) || []
    ) || [];

    // Incoming restock orders
    const { data: incomingRestocksData } = await supabaseAdmin
      .from('restock_orders')
      .select(`
        id,
        no_po,
        qty,
        product_id,
        suppliers (nama_supplier),
        products (nama_produk)
      `)
      .eq('status_pembayaran', 'Lunas')
      .eq('status_pengiriman', 'Dikirim')
      .order('created_at', { ascending: true });

    const incomingRestocks = incomingRestocksData?.map((ro: any) => ({
      id: ro.id,
      no_po: ro.no_po,
      nama_supplier: ro.suppliers?.nama_supplier || '-',
      nama_produk: ro.products?.nama_produk || '-',
      qty: ro.qty,
      product_id: ro.product_id,
    })) || [];

    // Critical stock products - fetch all and filter client-side
    const { data: allCriticalProducts } = await supabaseAdmin
      .from('products')
      .select('id, nama_produk, kategori, stok, stok_minimum')
      .order('stok', { ascending: true });

    const criticalStocks = allCriticalProducts?.filter(p => p.stok <= p.stok_minimum) || [];

    return NextResponse.json({
      antreanPacking: antreanPacking || 0,
      kedatanganBarang: kedatanganBarang || 0,
      stokKritis,
      totalUnitGudang,
      packingOrders,
      incomingRestocks,
      criticalStocks,
    });
  } catch (error) {
    console.error('Error fetching gudang dashboard data:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
