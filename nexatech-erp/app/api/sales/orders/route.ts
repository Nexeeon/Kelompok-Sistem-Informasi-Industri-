import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// GET - Get all sales orders (dengan filter optional)
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');
    const sales_id = searchParams.get('sales_id');

    let query = supabaseAdmin
      .from('sales_orders')
      .select(`
        id,
        no_pesanan,
        tanggal,
        total_harga,
        status,
        customers (
          id,
          nama_pelanggan,
          telepon,
          email
        ),
        sales_order_items (
          id,
          qty,
          harga_satuan,
          subtotal,
          products (
            id,
            nama_produk,
            sku,
            kategori
          )
        )
      `)
      .order('tanggal', { ascending: false });

    // Filter by status
    if (status) {
      query = query.eq('status', status);
    }

    // Filter by sales ID
    if (sales_id) {
      query = query.eq('sales_id', parseInt(sales_id));
    }

    const { data: orders, error } = await query.limit(100);

    if (error) {
      console.error('Error fetching sales orders:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil data pesanan' },
        { status: 500 }
      );
    }

    // Format response
    const formattedOrders = orders?.map((order: any) => ({
      id: order.id,
      no_pesanan: order.no_pesanan,
      tanggal: order.tanggal,
      total_harga: order.total_harga,
      status: order.status,
      customer: order.customers ? {
        id: order.customers.id,
        nama_pelanggan: order.customers.nama_pelanggan,
        telepon: order.customers.telepon,
        email: order.customers.email
      } : null,
      items: order.sales_order_items?.map((item: any) => ({
        id: item.id,
        qty: item.qty,
        harga_satuan: item.harga_satuan,
        subtotal: item.subtotal,
        product: item.products ? {
          id: item.products.id,
          nama_produk: item.products.nama_produk,
          sku: item.products.sku,
          kategori: item.products.kategori
        } : null
      })) || []
    })) || [];

    return NextResponse.json({ 
      success: true,
      orders: formattedOrders 
    });

  } catch (error) {
    console.error('Error in sales orders API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
