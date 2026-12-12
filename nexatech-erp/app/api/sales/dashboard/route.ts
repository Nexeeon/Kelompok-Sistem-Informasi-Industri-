import { NextResponse } from 'next/server';
import db from '@/lib/db';

export async function GET() {
  try {
    // Orders today
    const pesananHariIni = db
      .prepare(`
        SELECT COUNT(*) as count
        FROM sales_orders
        WHERE DATE(tanggal) = DATE('now')
      `)
      .get() as any;

    // Orders waiting for warehouse
    const menungguProses = db
      .prepare(`
        SELECT COUNT(*) as count
        FROM sales_orders
        WHERE status IN ('Menunggu Gudang', 'Diproses Gudang')
      `)
      .get() as any;

    // Orders ready to ship or completed
    const siapDikirim = db
      .prepare(`
        SELECT COUNT(*) as count
        FROM sales_orders
        WHERE status IN ('Siap Dikirim', 'Selesai')
      `)
      .get() as any;

    // Cancelled orders
    const dibatalkan = db
      .prepare(`
        SELECT COUNT(*) as count
        FROM sales_orders
        WHERE status = 'Dibatalkan'
      `)
      .get() as any;

    // All sales orders with details
    const salesOrders = db
      .prepare(`
        SELECT 
          so.id,
          so.no_pesanan,
          c.nama_pelanggan,
          GROUP_CONCAT(p.nama_produk, ', ') as products,
          so.total_harga,
          so.status,
          so.tanggal
        FROM sales_orders so
        JOIN customers c ON so.customer_id = c.id
        LEFT JOIN sales_order_items soi ON so.id = soi.sales_order_id
        LEFT JOIN products p ON soi.product_id = p.id
        GROUP BY so.id
        ORDER BY so.tanggal DESC
        LIMIT 20
      `)
      .all();

    return NextResponse.json({
      pesananHariIni: pesananHariIni.count,
      menungguProses: menungguProses.count,
      siapDikirim: siapDikirim.count,
      dibatalkan: dibatalkan.count,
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
