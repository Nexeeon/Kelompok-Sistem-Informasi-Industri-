import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    // Products needing restock - fetch all and filter client-side
    const { data: allProducts } = await supabaseAdmin
      .from('products')
      .select('id, nama_produk, kategori, stok, stok_minimum')
      .order('stok', { ascending: true });

    // Filter products where stok <= stok_minimum
    const restockRequests = allProducts?.filter(p => p.stok <= p.stok_minimum) || [];

    // Orders waiting for manager approval
    const { count: menungguPembayaran } = await supabaseAdmin
      .from('restock_orders')
      .select('*', { count: 'exact', head: true })
      .eq('status_pembayaran', 'Menunggu');

    // Orders in delivery
    const { count: barangDalamPengiriman } = await supabaseAdmin
      .from('restock_orders')
      .select('*', { count: 'exact', head: true })
      .eq('status_pengiriman', 'Dikirim');

    // Total active products
    const { count: totalProdukAktif } = await supabaseAdmin
      .from('products')
      .select('*', { count: 'exact', head: true });

    // All purchase orders with joins
    const { data: purchaseOrdersData } = await supabaseAdmin
      .from('restock_orders')
      .select(`
        id,
        no_po,
        status_pembayaran,
        status_pengiriman,
        suppliers!inner (nama_supplier),
        products!inner (nama_produk)
      `)
      .order('created_at', { ascending: false })
      .limit(10);

    // Format purchase orders
    const purchaseOrders = purchaseOrdersData?.map((po: any) => ({
      id: po.id,
      no_po: po.no_po,
      nama_supplier: po.suppliers?.nama_supplier || '-',
      nama_produk: po.products?.nama_produk || '-',
      status_pembayaran: po.status_pembayaran,
      status_pengiriman: po.status_pengiriman,
    })) || [];

    return NextResponse.json({
      permintaanRestock: restockRequests.length,
      menungguPembayaran: menungguPembayaran || 0,
      barangDalamPengiriman: barangDalamPengiriman || 0,
      totalProdukAktif: totalProdukAktif || 0,
      restockRequests,
      purchaseOrders,
    });
  } catch (error) {
    console.error('Error fetching admin dashboard data:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
