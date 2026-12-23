import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// POST - Create new sales order
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      customer_data, // { nama_pelanggan, telepon, email, alamat }
      items, // [{ product_id, qty, harga_satuan }]
      sales_id,
      total_harga 
    } = body;

    // Validation
    if (!customer_data || !items || items.length === 0 || !sales_id || !total_harga) {
      return NextResponse.json(
        { error: 'Data tidak lengkap. Pastikan customer, items, dan total harga terisi.' },
        { status: 400 }
      );
    }

    // Step 1: Check/Create Customer
    let customerId: number;

    // Check if customer exists by email or phone
    const { data: existingCustomer } = await supabaseAdmin
      .from('customers')
      .select('id')
      .or(`email.eq.${customer_data.email},telepon.eq.${customer_data.telepon}`)
      .single();

    if (existingCustomer) {
      customerId = existingCustomer.id;
      
      // Update customer data
      await supabaseAdmin
        .from('customers')
        .update({
          nama_pelanggan: customer_data.nama_pelanggan,
          telepon: customer_data.telepon,
          email: customer_data.email,
          alamat: customer_data.alamat
        })
        .eq('id', customerId);
    } else {
      // Create new customer
      const { data: newCustomer, error: customerError } = await supabaseAdmin
        .from('customers')
        .insert([{
          nama_pelanggan: customer_data.nama_pelanggan,
          telepon: customer_data.telepon,
          email: customer_data.email,
          alamat: customer_data.alamat
        }])
        .select('id')
        .single();

      if (customerError || !newCustomer) {
        throw new Error('Gagal membuat data pelanggan: ' + customerError?.message);
      }

      customerId = newCustomer.id;
    }

    // Step 2: Validate stock availability for all items
    for (const item of items) {
      const { data: product } = await supabaseAdmin
        .from('products')
        .select('stok, nama_produk')
        .eq('id', item.product_id)
        .single();

      if (!product) {
        return NextResponse.json(
          { error: `Produk dengan ID ${item.product_id} tidak ditemukan` },
          { status: 400 }
        );
      }

      if (product.stok < item.qty) {
        return NextResponse.json(
          { 
            error: `Stok tidak mencukupi untuk produk "${product.nama_produk}". Stok tersedia: ${product.stok}, diminta: ${item.qty}` 
          },
          { status: 400 }
        );
      }
    }

    // Step 3: Generate order number
    const orderDate = new Date();
    const year = orderDate.getFullYear();
    const month = String(orderDate.getMonth() + 1).padStart(2, '0');
    
    // Get last order number for this month
    const { data: lastOrder } = await supabaseAdmin
      .from('sales_orders')
      .select('no_pesanan')
      .like('no_pesanan', `SO-${year}${month}-%`)
      .order('no_pesanan', { ascending: false })
      .limit(1)
      .single();

    let orderNumber: string;
    if (lastOrder) {
      const lastNum = parseInt(lastOrder.no_pesanan.split('-')[2]);
      orderNumber = `SO-${year}${month}-${String(lastNum + 1).padStart(3, '0')}`;
    } else {
      orderNumber = `SO-${year}${month}-001`;
    }

    // Step 4: Create sales order
    const { data: salesOrder, error: orderError } = await supabaseAdmin
      .from('sales_orders')
      .insert([{
        no_pesanan: orderNumber,
        customer_id: customerId,
        sales_id: sales_id,
        total_harga: total_harga,
        status: 'Menunggu Gudang',
        tanggal: orderDate.toISOString()
      }])
      .select('id')
      .single();

    if (orderError || !salesOrder) {
      throw new Error('Gagal membuat pesanan: ' + orderError?.message);
    }

    // Step 5: Create sales order items
    const orderItems = items.map((item: any) => ({
      sales_order_id: salesOrder.id,
      product_id: item.product_id,
      qty: item.qty,
      harga_satuan: item.harga_satuan,
      subtotal: item.qty * item.harga_satuan
    }));

    const { error: itemsError } = await supabaseAdmin
      .from('sales_order_items')
      .insert(orderItems);

    if (itemsError) {
      // Rollback: delete the order
      await supabaseAdmin
        .from('sales_orders')
        .delete()
        .eq('id', salesOrder.id);

      throw new Error('Gagal menyimpan detail pesanan: ' + itemsError.message);
    }

    // Step 6: Create stock logs for reservation (optional - for audit trail)
    const stockLogs = items.map((item: any) => ({
      product_id: item.product_id,
      jenis_transaksi: 'Keluar',
      jumlah: item.qty,
      keterangan: `Pesanan ${orderNumber} - Reserved`,
      user_id: sales_id
    }));

    await supabaseAdmin
      .from('stock_logs')
      .insert(stockLogs);

    return NextResponse.json({ 
      success: true, 
      message: 'Pesanan berhasil dibuat',
      order: {
        id: salesOrder.id,
        no_pesanan: orderNumber,
        customer_id: customerId,
        total_harga: total_harga,
        status: 'Menunggu Gudang'
      }
    });

  } catch (error: any) {
    console.error('Error creating sales order:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
