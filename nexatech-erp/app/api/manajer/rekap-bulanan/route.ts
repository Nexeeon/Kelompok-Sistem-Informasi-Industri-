import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET - Monthly financial & operational recap integrating Sales + Procurement (PO)
export async function GET(request: NextRequest) {
  try {
    const monthParam = request.nextUrl.searchParams.get('month'); // format YYYY-MM
    const now = new Date();
    const selectedMonth =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam)
        ? monthParam
        : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const [selYear, selMon] = selectedMonth.split('-').map(Number);
    const monthStart = new Date(selYear, selMon - 1, 1);
    const monthEnd = new Date(selYear, selMon, 0, 23, 59, 59, 999);

    // Fetch all sales orders, restock orders, and stock logs
    const [salesRes, poRes, stockLogsRes] = await Promise.all([
      supabaseAdmin
        .from('sales_orders')
        .select(`
          id,
          no_pesanan,
          tanggal,
          total_harga,
          status,
          customers (nama_pelanggan)
        `)
        .order('tanggal', { ascending: false }),
      supabaseAdmin
        .from('restock_orders')
        .select(`
          id,
          no_po,
          qty,
          total_biaya,
          status_pembayaran,
          status_pengiriman,
          created_at,
          products (sku, nama_produk),
          suppliers (nama_supplier)
        `)
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('stock_logs')
        .select('id, jenis_transaksi, jumlah, created_at')
        .gte('created_at', monthStart.toISOString())
        .lte('created_at', monthEnd.toISOString()),
    ]);

    if (salesRes.error) throw salesRes.error;
    if (poRes.error) throw poRes.error;

    const allSales = salesRes.data || [];
    const allPOs = poRes.data || [];
    const monthLogs = stockLogsRes.data || [];

    // Filter selected month
    const monthSales = allSales.filter((o: any) => {
      const d = new Date(o.tanggal);
      return d >= monthStart && d <= monthEnd;
    });

    const monthPOs = allPOs.filter((po: any) => {
      const d = new Date(po.created_at);
      return d >= monthStart && d <= monthEnd;
    });

    const activeMonthSales = monthSales.filter((o: any) => o.status !== 'Dibatalkan');
    const validMonthPOs = monthPOs.filter((po: any) => po.status_pembayaran !== 'Ditolak');

    const totalPenjualan = activeMonthSales.reduce(
      (sum: number, o: any) => sum + Number(o.total_harga || 0),
      0
    );
    const totalPembelian = validMonthPOs.reduce(
      (sum: number, po: any) => sum + Number(po.total_biaya || 0),
      0
    );
    const labaKotor = totalPenjualan - totalPembelian;

    const totalOrder = monthSales.length;
    const orderSelesai = monthSales.filter(
      (o: any) => o.status === 'Selesai' || o.status === 'Siap Dikirim'
    ).length;
    const orderDibatalkan = monthSales.filter((o: any) => o.status === 'Dibatalkan').length;
    const tingkatKeberhasilan =
      totalOrder > 0 ? Math.round((orderSelesai / totalOrder) * 100) : 0;

    const barangKeluar = monthLogs
      .filter((l: any) => l.jenis_transaksi === 'Keluar')
      .reduce((sum: number, l: any) => sum + Number(l.jumlah || 0), 0);
    const barangMasuk = monthLogs
      .filter((l: any) => l.jenis_transaksi === 'Masuk')
      .reduce((sum: number, l: any) => sum + Number(l.jumlah || 0), 0);

    const poDisetujui = monthPOs.filter((po: any) => po.status_pembayaran === 'Lunas').length;
    const poTibaDiGudang = monthPOs.filter(
      (po: any) => po.status_pengiriman === 'Tiba di Gudang'
    ).length;

    // 6-month comparison centered up to selectedMonth
    const comparisonMap = new Map<
      string,
      {
        monthKey: string;
        monthLabel: string;
        totalPenjualan: number;
        totalPembelian: number;
        labaKotor: number;
        jumlahPenjualan: number;
        jumlahPO: number;
      }
    >();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(selYear, selMon - 1 - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
      comparisonMap.set(key, {
        monthKey: key,
        monthLabel: label,
        totalPenjualan: 0,
        totalPembelian: 0,
        labaKotor: 0,
        jumlahPenjualan: 0,
        jumlahPO: 0,
      });
    }

    for (const o of allSales) {
      if (o.status === 'Dibatalkan') continue;
      const d = new Date(o.tanggal);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = comparisonMap.get(key);
      if (bucket) {
        bucket.totalPenjualan += Number(o.total_harga || 0);
        bucket.jumlahPenjualan += 1;
      }
    }

    for (const po of allPOs) {
      if (po.status_pembayaran === 'Ditolak') continue;
      const d = new Date(po.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = comparisonMap.get(key);
      if (bucket) {
        bucket.totalPembelian += Number(po.total_biaya || 0);
        bucket.jumlahPO += 1;
      }
    }

    const monthlyComparison = Array.from(comparisonMap.values()).map((row) => ({
      ...row,
      labaKotor: row.totalPenjualan - row.totalPembelian,
    }));

    return NextResponse.json({
      success: true,
      selectedMonth,
      summary: {
        totalPenjualan,
        totalPembelian,
        labaKotor,
        jumlahTransaksiPenjualan: activeMonthSales.length,
        totalOrder,
        orderSelesai,
        orderDibatalkan,
        tingkatKeberhasilan,
        barangKeluar,
        barangMasuk,
        totalPO: monthPOs.length,
        poDisetujui,
        poTibaDiGudang,
      },
      monthlyComparison,
      salesDetails: monthSales.map((o: any) => ({
        id: o.id,
        no_pesanan: o.no_pesanan,
        tanggal: o.tanggal,
        nama_pelanggan: o.customers?.nama_pelanggan || '-',
        total_harga: Number(o.total_harga || 0),
        status: o.status,
      })),
      purchaseDetails: monthPOs.map((po: any) => ({
        id: po.id,
        no_po: po.no_po,
        tanggal: po.created_at,
        nama_supplier: po.suppliers?.nama_supplier || '-',
        nama_produk: po.products?.nama_produk || '-',
        qty: po.qty,
        total_biaya: Number(po.total_biaya || 0),
        status_pembayaran: po.status_pembayaran,
        status_pengiriman: po.status_pengiriman,
      })),
    });
  } catch (error) {
    console.error('Error in manajer rekap-bulanan GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

