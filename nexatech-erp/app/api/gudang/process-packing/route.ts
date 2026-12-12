import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  try {
    const { orderId, userId } = await request.json();

    // Get order items
    const { data: items, error: itemsError } = await supabaseAdmin
      .from('sales_order_items')
      .select('product_id, qty')
      .eq('sales_order_id', orderId);

    if (itemsError) throw itemsError;

    // Get order number for logging
    const { data: order, error: orderError } = await supabaseAdmin
      .from('sales_orders')
      .select('no_pesanan')
      .eq('id', orderId)
      .single();

    if (orderError) throw orderError;

    // Update stock for each item and create logs
    for (const item of items || []) {
      // Try using RPC first, fallback to manual update
      const { error: rpcError } = await supabaseAdmin.rpc('decrement_stock', {
        product_id_param: item.product_id,
        qty_param: item.qty
      });

      // Fallback if RPC doesn't exist or fails
      if (rpcError) {
        const { data: product } = await supabaseAdmin
          .from('products')
          .select('stok')
          .eq('id', item.product_id)
          .single();
        
        await supabaseAdmin
          .from('products')
          .update({ stok: (product?.stok || 0) - item.qty })
          .eq('id', item.product_id);
      }

      // Insert stock log
      await supabaseAdmin
        .from('stock_logs')
        .insert({
          product_id: item.product_id,
          jenis_transaksi: 'Keluar',
          jumlah: item.qty,
          keterangan: `Packing pesanan ${order.no_pesanan}`,
          user_id: userId,
        });
    }

    // Update order status
    await supabaseAdmin
      .from('sales_orders')
      .update({ status: 'Siap Dikirim' })
      .eq('id', orderId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error processing packing:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
