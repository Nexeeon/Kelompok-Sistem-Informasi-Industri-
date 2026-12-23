import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireActor } from '@/lib/api-auth';

export async function GET(request: NextRequest) {
  const auth = await requireActor(request, [
    'admin.pengadaan',
    'admin.bayar_invoice',
    'approval.restock',
    'approval.pembayaran',
  ]);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const statusParam = request.nextUrl.searchParams.get('status');

    let query = supabaseAdmin
      .from('invoices')
      .select(`
        *,
        restock_orders (
          id,
          no_po,
          status_pembayaran,
          status_pengiriman
        ),
        restock_requests (
          id,
          status
        )
      `)
      .order('created_at', { ascending: false });

    if (statusParam && statusParam !== 'ALL') {
      query = query.eq('status', statusParam);
    }

    const { data, error } = await query;

    if (error) {
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        return NextResponse.json({
          success: true,
          migrationPending: true,
          invoices: [],
        });
      }
      throw error;
    }

    const invoices = (data || []).map((inv: any) => ({
      ...inv,
      total_amount: Number(inv.total_amount || 0),
      paid_amount: inv.paid_amount !== null && inv.paid_amount !== undefined ? Number(inv.paid_amount) : null,
      items_snapshot: Array.isArray(inv.items_snapshot) ? inv.items_snapshot : [],
    }));

    return NextResponse.json({
      success: true,
      invoices,
    });
  } catch (err) {
    console.error('Error fetching invoices:', err);
    return NextResponse.json(
      { error: 'Gagal mengambil daftar invoice' },
      { status: 500 }
    );
  }
}

