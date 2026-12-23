import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireActor } from '@/lib/api-auth';

function parseReturnLog(log: any, supplierByPo: Map<string, string>) {
  const raw = String(log.keterangan || '');
  const poMatch = raw.match(/^\[RETURN PO ([^\]]+)\]\s*(.*)$/);
  const noPo = poMatch ? poMatch[1].trim() : '-';
  const rest = poMatch ? poMatch[2].trim() : raw;

  const statusSplit = rest.split(/\s*\|\s*Status:\s*/);
  const alasan = statusSplit[0]?.trim() || '-';
  const status = statusSplit[1]?.trim() || 'Menunggu Penggantian Supplier';

  return {
    id: log.id,
    no_po: noPo,
    nama_supplier: supplierByPo.get(noPo) || '-',
    product_id: log.product_id,
    sku: log.products?.sku || '-',
    nama_produk: log.products?.nama_produk || '-',
    qty_returned: log.jumlah,
    alasan,
    status,
    petugas: log.users?.nama || '-',
    created_at: log.created_at,
  };
}

// GET - List all goods return records
export async function GET(request: NextRequest) {
  const auth = await requireActor(request, ['gudang.retur', 'gudang.receiving']);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const [logsRes, poRes] = await Promise.all([
      supabaseAdmin
        .from('stock_logs')
        .select(`
          id,
          product_id,
          jumlah,
          keterangan,
          created_at,
          products (id, sku, nama_produk),
          users (id, nama)
        `)
        .like('keterangan', '[RETURN PO %')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('restock_orders')
        .select('no_po, suppliers (nama_supplier)'),
    ]);

    if (logsRes.error) {
      console.error('Error fetching return logs:', logsRes.error);
      return NextResponse.json(
        { error: 'Gagal mengambil data pengembalian barang' },
        { status: 500 }
      );
    }

    const supplierByPo = new Map<string, string>();
    for (const po of poRes.data || []) {
      const sup = Array.isArray((po as any).suppliers)
        ? (po as any).suppliers[0]
        : (po as any).suppliers;
      if (po.no_po && sup?.nama_supplier) {
        supplierByPo.set(po.no_po, sup.nama_supplier);
      }
    }

    const returns = (logsRes.data || []).map((log: any) =>
      parseReturnLog(log, supplierByPo)
    );

    return NextResponse.json({ success: true, returns });
  } catch (error) {
    console.error('Error in gudang returns GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Submit a new goods return for damaged incoming items
export async function POST(request: NextRequest) {
  const auth = await requireActor(request, 'gudang.retur');
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const body = await request.json();
    const { no_po, product_id, qty_returned, alasan, user_id } = body;

    const qtyNum = Number(qty_returned);
    if (!no_po || !product_id || !qtyNum || qtyNum <= 0 || !alasan?.trim() || !user_id) {
      return NextResponse.json(
        { error: 'No. PO, produk, jumlah retur (> 0), dan alasan kerusakan wajib diisi' },
        { status: 400 }
      );
    }

    const keterangan = `[RETURN PO ${no_po}] ${alasan.trim()} | Status: Menunggu Penggantian Supplier`;

    const { data: created, error } = await supabaseAdmin
      .from('stock_logs')
      .insert([
        {
          product_id: Number(product_id),
          jenis_transaksi: 'Penyesuaian',
          jumlah: qtyNum,
          keterangan,
          user_id: Number(user_id),
        },
      ])
      .select('id, product_id, jumlah, keterangan, created_at')
      .single();

    if (error || !created) {
      console.error('Error creating return record:', error);
      return NextResponse.json(
        { error: 'Gagal mencatat pengembalian barang: ' + (error?.message || '') },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Pengembalian ${qtyNum} unit untuk ${no_po} berhasil dicatat (tidak ditambahkan ke stok siap jual)`,
      returnRecord: created,
    });
  } catch (error) {
    console.error('Error in gudang returns POST:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Update return status (e.g., Selesai Diretur)
export async function PUT(request: NextRequest) {
  const auth = await requireActor(request, 'gudang.retur');
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { id, status } = await request.json();
    if (!id || !status) {
      return NextResponse.json({ error: 'ID dan status wajib diisi' }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('stock_logs')
      .select('id, keterangan')
      .eq('id', Number(id))
      .single();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: 'Data retur tidak ditemukan' }, { status: 404 });
    }

    const baseText = String(existing.keterangan || '').split(/\s*\|\s*Status:\s*/)[0];
    const updatedKeterangan = `${baseText} | Status: ${status}`;

    const { error: updateErr } = await supabaseAdmin
      .from('stock_logs')
      .update({ keterangan: updatedKeterangan })
      .eq('id', Number(id));

    if (updateErr) {
      return NextResponse.json({ error: 'Gagal memperbarui status retur' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: `Status pengembalian diperbarui menjadi "${status}"`,
    });
  } catch (error) {
    console.error('Error in gudang returns PUT:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

