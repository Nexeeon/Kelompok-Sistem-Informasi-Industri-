import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  try {
    const { restockId, productId, qty, userId } = await request.json();

    // Get PO number for logging
    const { data: restock, error: restockError } = await supabaseAdmin
      .from('restock_orders')
      .select('no_po')
      .eq('id', restockId)
      .single();

    if (restockError) throw restockError;

    // Update restock order status
    await supabaseAdmin
      .from('restock_orders')
      .update({ status_pengiriman: 'Tiba di Gudang' })
      .eq('id', restockId);

    // Try using RPC first, fallback to manual update
    const { error: rpcError } = await supabaseAdmin.rpc('increment_stock', {
      product_id_param: productId,
      qty_param: qty
    });

    // Fallback if RPC doesn't exist or fails
    if (rpcError) {
      const { data: product } = await supabaseAdmin
        .from('products')
        .select('stok')
        .eq('id', productId)
        .single();
      
      await supabaseAdmin
        .from('products')
        .update({ stok: (product?.stok || 0) + qty })
        .eq('id', productId);
    }

    // Insert stock log
    await supabaseAdmin
      .from('stock_logs')
      .insert({
        product_id: productId,
        jenis_transaksi: 'Masuk',
        jumlah: qty,
        keterangan: `Restock dari PO ${restock.no_po}`,
        user_id: userId,
      });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error verifying arrival:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
