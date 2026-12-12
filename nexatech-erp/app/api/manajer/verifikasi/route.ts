import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  try {
    const { orderId, action, userId } = await request.json();

    if (action === 'approve') {
      // Update restock order status
      const { error } = await supabaseAdmin
        .from('restock_orders')
        .update({
          status_pembayaran: 'Lunas',
          status_pengiriman: 'Dikirim',
          approved_by: userId,
        })
        .eq('id', orderId);

      if (error) {
        console.error('Error approving restock order:', error);
        return NextResponse.json(
          { error: 'Gagal approve PO' },
          { status: 500 }
        );
      }
    } else if (action === 'reject') {
      const { error } = await supabaseAdmin
        .from('restock_orders')
        .update({
          status_pembayaran: 'Ditolak',
          approved_by: userId,
        })
        .eq('id', orderId);

      if (error) {
        console.error('Error rejecting restock order:', error);
        return NextResponse.json(
          { error: 'Gagal reject PO' },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error processing verification:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
