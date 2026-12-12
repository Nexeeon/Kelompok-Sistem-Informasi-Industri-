import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { restockId, productId, qty, userId } = await request.json();

    // Update restock order status
    const updateRestock = db.prepare(`
      UPDATE restock_orders
      SET status_pengiriman = 'Tiba di Gudang'
      WHERE id = ?
    `);

    // Update product stock
    const updateStock = db.prepare(`
      UPDATE products
      SET stok = stok + ?
      WHERE id = ?
    `);

    // Insert stock log
    const insertLog = db.prepare(`
      INSERT INTO stock_logs (product_id, jenis_transaksi, jumlah, keterangan, user_id)
      VALUES (?, 'Masuk', ?, ?, ?)
    `);

    // Get PO number for logging
    const restock = db.prepare('SELECT no_po FROM restock_orders WHERE id = ?').get(restockId) as any;

    // Execute updates
    updateRestock.run(restockId);
    updateStock.run(qty, productId);
    insertLog.run(productId, qty, `Restock dari PO ${restock.no_po}`, userId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error verifying arrival:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
