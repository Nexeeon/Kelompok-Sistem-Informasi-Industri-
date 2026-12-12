import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { orderId, userId } = await request.json();

    // Start transaction
    const updateOrder = db.prepare(`
      UPDATE sales_orders
      SET status = 'Siap Dikirim'
      WHERE id = ?
    `);

    const getOrderItems = db.prepare(`
      SELECT product_id, qty
      FROM sales_order_items
      WHERE sales_order_id = ?
    `);

    const updateStock = db.prepare(`
      UPDATE products
      SET stok = stok - ?
      WHERE id = ?
    `);

    const insertLog = db.prepare(`
      INSERT INTO stock_logs (product_id, jenis_transaksi, jumlah, keterangan, user_id)
      VALUES (?, 'Keluar', ?, ?, ?)
    `);

    // Get order items
    const items = getOrderItems.all(orderId) as any[];

    // Get order number for logging
    const order = db.prepare('SELECT no_pesanan FROM sales_orders WHERE id = ?').get(orderId) as any;

    // Update stock for each item
    for (const item of items) {
      updateStock.run(item.qty, item.product_id);
      insertLog.run(item.product_id, item.qty, `Packing pesanan ${order.no_pesanan}`, userId);
    }

    // Update order status
    updateOrder.run(orderId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error processing packing:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
