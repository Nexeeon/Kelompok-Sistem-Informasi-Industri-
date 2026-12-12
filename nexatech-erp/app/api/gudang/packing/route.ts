import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// GET - Fetch sales orders for warehouse packing queue
export async function GET(request: NextRequest) {
  try {
    const statusParam = request.nextUrl.searchParams.get('status');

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
          alamat
        ),
        sales_user:users!sales_orders_sales_id_fkey (
          id,
          nama
        ),
        sales_order_items (
          id,
          product_id,
          qty,
          harga_satuan,
          subtotal,
          products (
            id,
            sku,
            nama_produk,
            kategori,
            stok,
            lokasi_rak
          )
        )
      `)
      .order('tanggal', { ascending: true });

    if (statusParam && statusParam !== 'Semua') {
      if (statusParam === 'Antrean') {
        query = query.in('status', ['Menunggu Gudang', 'Diproses Gudang']);
      } else {
        query = query.eq('status', statusParam);
      }
    } else if (!statusParam) {
      query = query.in('status', ['Menunggu Gudang', 'Diproses Gudang', 'Siap Dikirim', 'Selesai']);
    }

    const { data: orders, error } = await query;

    if (error) {
      console.error('Error fetching packing queue:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil antrean packing' },
        { status: 500 }
      );
    }

    const formattedOrders = (orders || []).map((order: any) => ({
      id: order.id,
      no_pesanan: order.no_pesanan,
      tanggal: order.tanggal,
      total_harga: Number(order.total_harga),
      status: order.status,
      sales_nama: order.sales_user?.nama || '-',
      customer: order.customers
        ? {
            id: order.customers.id,
            nama_pelanggan: order.customers.nama_pelanggan,
            telepon: order.customers.telepon,
            alamat: order.customers.alamat,
          }
        : null,
      items: (order.sales_order_items || []).map((item: any) => ({
        id: item.id,
        product_id: item.product_id,
        qty: item.qty,
        harga_satuan: Number(item.harga_satuan),
        subtotal: Number(item.subtotal),
        product: item.products
          ? {
              id: item.products.id,
              sku: item.products.sku,
              nama_produk: item.products.nama_produk,
              kategori: item.products.kategori,
              stok: item.products.stok,
              lokasi_rak: item.products.lokasi_rak || '-',
            }
          : null,
      })),
    }));

    return NextResponse.json({
      success: true,
      orders: formattedOrders,
    });
  } catch (error) {
    console.error('Error in packing queue GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

