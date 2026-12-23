import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET - Sales report data with date range, status filter, top products, and monthly chart
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const status = searchParams.get('status');

    // Fetch all sales orders with items & customer & sales user
    const { data: allOrdersData, error } = await supabaseAdmin
      .from('sales_orders')
      .select(`
        id,
        no_pesanan,
        customer_id,
        sales_id,
        tanggal,
        total_harga,
        status,
        customers (id, nama_pelanggan, telepon, email),
        sales_user:users!sales_orders_sales_id_fkey (id, nama),
        sales_order_items (
          id,
          product_id,
          qty,
          harga_satuan,
          subtotal,
          products (id, sku, nama_produk, kategori)
        )
      `)
      .order('tanggal', { ascending: false })
      .limit(200);

    if (error) {
      console.error('Error fetching sales report:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil laporan penjualan' },
        { status: 500 }
      );
    }

    const allOrders = allOrdersData || [];

    // Time boundaries for summary KPIs
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfToday.getDate() - 6);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const activeAllOrders = allOrders.filter((o: any) => o.status !== 'Dibatalkan');

    const penjualanHariIni = activeAllOrders
      .filter((o: any) => new Date(o.tanggal) >= startOfToday)
      .reduce((sum: number, o: any) => sum + Number(o.total_harga || 0), 0);

    const penjualanMingguIni = activeAllOrders
      .filter((o: any) => new Date(o.tanggal) >= startOfWeek)
      .reduce((sum: number, o: any) => sum + Number(o.total_harga || 0), 0);

    const penjualanBulanIni = activeAllOrders
      .filter((o: any) => new Date(o.tanggal) >= startOfMonth)
      .reduce((sum: number, o: any) => sum + Number(o.total_harga || 0), 0);

    // Apply user filters
    const filteredOrders = allOrders.filter((o: any) => {
      const orderDate = new Date(o.tanggal);
      if (startDate) {
        const start = new Date(`${startDate}T00:00:00`);
        if (orderDate < start) return false;
      }
      if (endDate) {
        const end = new Date(`${endDate}T23:59:59.999`);
        if (orderDate > end) return false;
      }
      if (status && o.status !== status) {
        return false;
      }
      return true;
    });

    const filteredActiveOrders = filteredOrders.filter((o: any) => o.status !== 'Dibatalkan');
    const totalPendapatan = filteredActiveOrders.reduce(
      (sum: number, o: any) => sum + Number(o.total_harga || 0),
      0
    );

    // Monthly chart data (last 6 months)
    const monthlyMap = new Map<string, { bulan: string; totalPenjualan: number; jumlahOrder: number }>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
      monthlyMap.set(key, { bulan: label, totalPenjualan: 0, jumlahOrder: 0 });
    }

    for (const o of activeAllOrders) {
      const d = new Date(o.tanggal);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthlyMap.get(key);
      if (bucket) {
        bucket.totalPenjualan += Number(o.total_harga || 0);
        bucket.jumlahOrder += 1;
      }
    }

    // Top products from filtered active orders
    const productStats = new Map<
      number,
      { product_id: number; sku: string; nama_produk: string; kategori: string; total_qty: number; total_pendapatan: number }
    >();

    for (const o of filteredActiveOrders) {
      for (const item of (o as any).sales_order_items || []) {
        const prod = Array.isArray(item.products) ? item.products[0] : item.products;
        if (!prod) continue;
        const existing = productStats.get(prod.id) || {
          product_id: prod.id,
          sku: prod.sku,
          nama_produk: prod.nama_produk,
          kategori: prod.kategori,
          total_qty: 0,
          total_pendapatan: 0,
        };
        existing.total_qty += Number(item.qty || 0);
        existing.total_pendapatan += Number(item.subtotal || 0);
        productStats.set(prod.id, existing);
      }
    }

    const topProducts = Array.from(productStats.values())
      .sort((a, b) => b.total_pendapatan - a.total_pendapatan)
      .slice(0, 10);

    const formattedOrders = filteredOrders.map((o: any) => ({
      id: o.id,
      no_pesanan: o.no_pesanan,
      tanggal: o.tanggal,
      total_harga: Number(o.total_harga || 0),
      status: o.status,
      sales_nama: o.sales_user?.nama || '-',
      customer: o.customers
        ? {
            id: o.customers.id,
            nama_pelanggan: o.customers.nama_pelanggan,
            telepon: o.customers.telepon,
            email: o.customers.email,
          }
        : null,
      items: (o.sales_order_items || []).map((item: any) => ({
        id: item.id,
        product_id: item.product_id,
        qty: item.qty,
        harga_satuan: Number(item.harga_satuan || 0),
        subtotal: Number(item.subtotal || 0),
        product: item.products || null,
      })),
    }));

    return NextResponse.json({
      success: true,
      summary: {
        penjualanHariIni,
        penjualanMingguIni,
        penjualanBulanIni,
        totalPendapatan,
        totalTransaksi: filteredOrders.length,
        totalTransaksiAktif: filteredActiveOrders.length,
      },
      monthlyChart: Array.from(monthlyMap.values()),
      topProducts,
      orders: formattedOrders,
    });
  } catch (error) {
    console.error('Error in manajer laporan-penjualan GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Record sales adjustment or manual sales order by Manager
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      mode, // 'adjust_order' | 'manual_entry'
      order_id,
      total_harga,
      status,
      customer_id,
      product_id,
      qty,
      harga_satuan,
      tanggal,
      user_id,
    } = body;

    if (mode === 'adjust_order') {
      if (!order_id) {
        return NextResponse.json({ error: 'ID pesanan wajib diisi' }, { status: 400 });
      }

      const updateFields: Record<string, any> = {};
      if (total_harga !== undefined && Number(total_harga) >= 0) {
        updateFields.total_harga = Number(total_harga);
      }
      if (status) {
        updateFields.status = status;
      }

      const { data: updated, error } = await supabaseAdmin
        .from('sales_orders')
        .update(updateFields)
        .eq('id', Number(order_id))
        .select()
        .single();

      if (error) {
        return NextResponse.json(
          { error: 'Gagal menyesuaikan pesanan: ' + error.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: 'Penyesuaian laporan penjualan berhasil disimpan',
        order: updated,
      });
    }

    // mode === 'manual_entry': Create manual sales entry / adjustment record
    const parsedQty = Number(qty || 1);
    const parsedPrice = Number(harga_satuan || 0);
    const finalTotal = Number(total_harga ?? parsedQty * parsedPrice);

    if (!customer_id || !product_id || parsedQty <= 0 || finalTotal <= 0 || !user_id) {
      return NextResponse.json(
        { error: 'Pelanggan, produk, jumlah, dan nominal wajib diisi' },
        { status: 400 }
      );
    }

    const orderDate = tanggal ? new Date(tanggal) : new Date();
    const prefix = `SO-ADJ-${orderDate.getFullYear()}${String(orderDate.getMonth() + 1).padStart(2, '0')}-`;
    const suffix = String(Date.now()).slice(-4);
    const noPesanan = `${prefix}${suffix}`;

    const { data: createdOrder, error: orderError } = await supabaseAdmin
      .from('sales_orders')
      .insert([
        {
          no_pesanan: noPesanan,
          customer_id: Number(customer_id),
          sales_id: Number(user_id),
          tanggal: orderDate.toISOString(),
          total_harga: finalTotal,
          status: status || 'Selesai',
        },
      ])
      .select('id, no_pesanan')
      .single();

    if (orderError || !createdOrder) {
      return NextResponse.json(
        { error: 'Gagal menyimpan catatan penjualan: ' + (orderError?.message || '') },
        { status: 400 }
      );
    }

    await supabaseAdmin.from('sales_order_items').insert([
      {
        sales_order_id: createdOrder.id,
        product_id: Number(product_id),
        qty: parsedQty,
        harga_satuan: parsedPrice > 0 ? parsedPrice : Math.round(finalTotal / parsedQty),
        subtotal: finalTotal,
      },
    ]);

    return NextResponse.json({
      success: true,
      message: `Catatan penjualan ${createdOrder.no_pesanan} berhasil disimpan ke Supabase`,
      order: createdOrder,
    });
  } catch (error) {
    console.error('Error in manajer laporan-penjualan POST:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

