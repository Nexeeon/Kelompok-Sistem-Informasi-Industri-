import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function GET() {
  try {
    const [
      gudangReqRes,
      allProductsRes,
      menungguRes,
      pengirimanRes,
      purchaseOrdersRes,
    ] = await Promise.all([
      supabaseAdmin
        .from('restock_requests')
        .select(`
          id,
          product_id,
          qty_requested,
          alasan,
          status,
          created_at,
          products (id, sku, nama_produk, kategori, stok, stok_minimum, harga, harga_beli),
          users!restock_requests_requested_by_fkey (id, nama)
        `)
        .eq('status', 'Pending')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('products')
        .select('id, sku, nama_produk, kategori, stok, stok_minimum, harga, harga_beli')
        .order('stok', { ascending: true }),
      supabaseAdmin
        .from('restock_orders')
        .select('*', { count: 'exact', head: true })
        .eq('status_pembayaran', 'Menunggu'),
      supabaseAdmin
        .from('restock_orders')
        .select('*', { count: 'exact', head: true })
        .eq('status_pengiriman', 'Dikirim'),
      supabaseAdmin
        .from('restock_orders')
        .select(`
          id,
          no_po,
          qty,
          total_biaya,
          status_pembayaran,
          status_pengiriman,
          suppliers (nama_supplier),
          products (nama_produk)
        `)
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    const allProducts = allProductsRes.data || [];
    const criticalProducts = allProducts.filter((p) => p.stok <= p.stok_minimum);

    const restockRequests = (gudangReqRes.data || []).map((req: any) => ({
      id: req.id,
      product_id: req.product_id,
      qty_requested: req.qty_requested,
      alasan: req.alasan,
      status: req.status,
      created_at: req.created_at,
      requested_by_nama: req.users?.nama || 'Staff Gudang',
      nama_produk: req.products?.nama_produk || '-',
      sku: req.products?.sku || '-',
      kategori: req.products?.kategori || '-',
      stok: req.products?.stok ?? 0,
      stok_minimum: req.products?.stok_minimum ?? 0,
      harga_beli: req.products?.harga_beli ?? Math.round(Number(req.products?.harga || 0) * 0.7),
    }));

    const purchaseOrders =
      purchaseOrdersRes.data?.map((po: any) => ({
        id: po.id,
        no_po: po.no_po,
        qty: po.qty,
        total_biaya: Number(po.total_biaya || 0),
        nama_supplier: po.suppliers?.nama_supplier || '-',
        nama_produk: po.products?.nama_produk || '-',
        status_pembayaran: po.status_pembayaran,
        status_pengiriman: po.status_pengiriman,
      })) || [];

    return NextResponse.json({
      permintaanRestock: restockRequests.length,
      menungguPembayaran: menungguRes.count || 0,
      barangDalamPengiriman: pengirimanRes.count || 0,
      totalProdukAktif: allProducts.length,
      restockRequests,
      criticalProducts,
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
