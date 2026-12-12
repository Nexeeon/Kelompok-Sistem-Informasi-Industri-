import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    // Orders waiting for packing
    const { count: antreanPacking } = await supabaseAdmin
      .from('sales_orders')
      .select('*', { count: 'exact', head: true })
      .in('status', ['Menunggu Gudang', 'Diproses Gudang']);

    // Incoming restocks (paid, ready to verify)
    const { count: kedatanganBarang } = await supabaseAdmin
      .from('restock_orders')
      .select('*', { count: 'exact', head: true })
      .eq('status_pembayaran', 'Lunas')
      .eq('status_pengiriman', 'Dikirim');

    // All products for KPI, critical list, and restock request dropdown
    const { data: allProductsData } = await supabaseAdmin
      .from('products')
      .select('id, sku, nama_produk, kategori, stok, stok_minimum, lokasi_rak')
      .order('stok', { ascending: true });

    const allProducts = allProductsData || [];
    const criticalStocks = allProducts.filter((p) => p.stok <= p.stok_minimum);
    const stokKritis = criticalStocks.length;
    const totalUnitGudang = allProducts.reduce((sum, p) => sum + (p.stok || 0), 0);

    // Packing orders with product details
    const { data: packingOrdersData } = await supabaseAdmin
      .from('sales_orders')
      .select(`
        id,
        no_pesanan,
        tanggal,
        status,
        sales_order_items (
          qty,
          products (nama_produk, lokasi_rak)
        )
      `)
      .in('status', ['Menunggu Gudang', 'Diproses Gudang'])
      .order('tanggal', { ascending: true });

    const packingOrders =
      packingOrdersData?.flatMap(
        (order: any) =>
          order.sales_order_items?.map((item: any) => ({
            id: order.id,
            no_pesanan: order.no_pesanan,
            status: order.status,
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

    const incomingRestocks =
      incomingRestocksData?.map((ro: any) => ({
        id: ro.id,
        no_po: ro.no_po,
        nama_supplier: ro.suppliers?.nama_supplier || '-',
        nama_produk: ro.products?.nama_produk || '-',
        qty: ro.qty,
        product_id: ro.product_id,
      })) || [];

    // Restock requests submitted by Gudang
    const { data: restockRequestsData } = await supabaseAdmin
      .from('restock_requests')
      .select(`
        id,
        product_id,
        qty_requested,
        alasan,
        status,
        created_at,
        products (id, sku, nama_produk, kategori, stok, stok_minimum),
        users!restock_requests_requested_by_fkey (id, nama)
      `)
      .order('created_at', { ascending: false });

    return NextResponse.json({
      antreanPacking: antreanPacking || 0,
      kedatanganBarang: kedatanganBarang || 0,
      stokKritis,
      totalUnitGudang,
      packingOrders,
      incomingRestocks,
      criticalStocks,
      allProducts,
      restockRequests: restockRequestsData || [],
    });
  } catch (error) {
    console.error('Error fetching gudang dashboard data:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
