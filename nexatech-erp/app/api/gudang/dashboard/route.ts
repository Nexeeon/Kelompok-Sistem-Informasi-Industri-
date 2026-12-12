import { NextResponse } from 'next/server';
import db from '@/lib/db';

export async function GET() {
  try {
    // Orders waiting for packing
    const antreanPacking = db
      .prepare(`
        SELECT COUNT(*) as count
        FROM sales_orders
        WHERE status = 'Menunggu Gudang'
      `)
      .get() as any;

    // Incoming restocks (paid, ready to verify)
    const kedatanganBarang = db
      .prepare(`
        SELECT COUNT(*) as count
        FROM restock_orders
        WHERE status_pembayaran = 'Lunas' AND status_pengiriman = 'Dikirim'
      `)
      .get() as any;

    // Critical stock products
    const stokKritis = db
      .prepare(`
        SELECT COUNT(*) as count
        FROM products
        WHERE stok <= stok_minimum
      `)
      .get() as any;

    // Total units in warehouse
    const totalUnitGudang = db
      .prepare(`
        SELECT COALESCE(SUM(stok), 0) as total
        FROM products
      `)
      .get() as any;

    // Packing orders with product details
    const packingOrders = db
      .prepare(`
        SELECT 
          so.id,
          so.no_pesanan,
          p.nama_produk,
          p.lokasi_rak,
          soi.qty
        FROM sales_orders so
        JOIN sales_order_items soi ON so.id = soi.sales_order_id
        JOIN products p ON soi.product_id = p.id
        WHERE so.status = 'Menunggu Gudang'
        ORDER BY so.tanggal ASC
      `)
      .all();

    // Incoming restock orders
    const incomingRestocks = db
      .prepare(`
        SELECT 
          ro.id,
          ro.no_po,
          s.nama_supplier,
          p.nama_produk,
          ro.qty,
          ro.product_id
        FROM restock_orders ro
        JOIN suppliers s ON ro.supplier_id = s.id
        JOIN products p ON ro.product_id = p.id
        WHERE ro.status_pembayaran = 'Lunas' AND ro.status_pengiriman = 'Dikirim'
        ORDER BY ro.created_at ASC
      `)
      .all();

    // Critical stock products
    const criticalStocks = db
      .prepare(`
        SELECT id, nama_produk, kategori, stok, stok_minimum
        FROM products
        WHERE stok <= stok_minimum
        ORDER BY stok ASC
      `)
      .all();

    return NextResponse.json({
      antreanPacking: antreanPacking.count,
      kedatanganBarang: kedatanganBarang.count,
      stokKritis: stokKritis.count,
      totalUnitGudang: totalUnitGudang.total,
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
