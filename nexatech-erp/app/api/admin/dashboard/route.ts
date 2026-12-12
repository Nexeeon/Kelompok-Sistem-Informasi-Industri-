import { NextResponse } from 'next/server';
import db from '@/lib/db';

export async function GET() {
  try {
    // Products needing restock
    const restockRequests = db
      .prepare(`
        SELECT id, nama_produk, kategori, stok, stok_minimum
        FROM products
        WHERE stok <= stok_minimum
        ORDER BY stok ASC
      `)
      .all();

    // Orders waiting for manager approval
    const menungguPembayaran = db
      .prepare(`
        SELECT COUNT(*) as count
        FROM restock_orders
        WHERE status_pembayaran = 'Menunggu'
      `)
      .get() as any;

    // Orders in delivery
    const barangDalamPengiriman = db
      .prepare(`
        SELECT COUNT(*) as count
        FROM restock_orders
        WHERE status_pengiriman = 'Dikirim'
      `)
      .get() as any;

    // Total active products
    const totalProdukAktif = db
      .prepare('SELECT COUNT(*) as count FROM products')
      .get() as any;

    // All purchase orders
    const purchaseOrders = db
      .prepare(`
        SELECT 
          ro.id,
          ro.no_po,
          s.nama_supplier,
          p.nama_produk,
          ro.status_pembayaran,
          ro.status_pengiriman
        FROM restock_orders ro
        JOIN suppliers s ON ro.supplier_id = s.id
        JOIN products p ON ro.product_id = p.id
        ORDER BY ro.created_at DESC
        LIMIT 10
      `)
      .all();

    return NextResponse.json({
      permintaanRestock: restockRequests.length,
      menungguPembayaran: menungguPembayaran.count,
      barangDalamPengiriman: barangDalamPengiriman.count,
      totalProdukAktif: totalProdukAktif.count,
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
