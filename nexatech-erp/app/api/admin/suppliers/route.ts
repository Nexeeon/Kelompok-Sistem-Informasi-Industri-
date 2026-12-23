import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

function parseSupplierRecord(row: any) {
  // If extended columns already exist natively
  if (row.pic !== undefined || row.email !== undefined || row.kategori_produk !== undefined || row.telepon !== undefined) {
    return {
      id: row.id,
      nama_supplier: row.nama_supplier,
      pic: row.pic || '',
      telepon: row.telepon || row.kontak || '',
      kontak: row.kontak || row.telepon || '',
      email: row.email || '',
      alamat: row.alamat || '',
      kategori_produk: row.kategori_produk || '',
    };
  }

  // Parse structured metadata if stored in base columns (nama_supplier, kontak, alamat)
  const rawKontak = String(row.kontak || '');
  const rawAlamat = String(row.alamat || '');

  let telepon = rawKontak;
  let pic = '';
  const picMatch = rawKontak.match(/^(.*?)\s*\(PIC:\s*(.*?)\)$/);
  if (picMatch) {
    telepon = picMatch[1].trim();
    pic = picMatch[2].trim();
  }

  let alamat = rawAlamat;
  let email = '';
  let kategori_produk = '';
  const metaMatch = rawAlamat.match(/^(.*?)\s*\|\s*Email:\s*(.*?)\s*\|\s*Kategori:\s*(.*)$/);
  if (metaMatch) {
    alamat = metaMatch[1].trim();
    email = metaMatch[2].trim() === '-' ? '' : metaMatch[2].trim();
    kategori_produk = metaMatch[3].trim() === '-' ? '' : metaMatch[3].trim();
  }

  return {
    id: row.id,
    nama_supplier: row.nama_supplier,
    pic,
    telepon,
    kontak: telepon,
    email,
    alamat,
    kategori_produk,
  };
}

// GET all suppliers
export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('suppliers')
      .select('*')
      .order('id', { ascending: true });

    if (error) {
      console.error('Error fetching suppliers:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil data pemasok' },
        { status: 500 }
      );
    }

    const suppliers = (data || []).map(parseSupplierRecord);
    return NextResponse.json({ success: true, suppliers });
  } catch (error) {
    console.error('Error in suppliers GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Create new supplier
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { nama_supplier, pic, telepon, kontak, email, alamat, kategori_produk } = body;

    const phoneValue = (telepon || kontak || '').trim();
    if (!nama_supplier?.trim()) {
      return NextResponse.json(
        { error: 'Nama pemasok wajib diisi' },
        { status: 400 }
      );
    }

    // First try extended payload in case extra columns exist
    const extendedPayload = {
      nama_supplier: nama_supplier.trim(),
      kontak: phoneValue || null,
      alamat: alamat?.trim() || null,
      pic: pic?.trim() || null,
      telepon: phoneValue || null,
      email: email?.trim() || null,
      kategori_produk: kategori_produk?.trim() || null,
    };

    let { data, error } = await supabaseAdmin
      .from('suppliers')
      .insert([extendedPayload])
      .select()
      .single();

    // Fallback to base 3 columns if extended columns are not in Supabase schema
    if (error && (error.message?.includes('column') || error.code === 'PGRST204')) {
      const formattedKontak = pic?.trim()
        ? `${phoneValue} (PIC: ${pic.trim()})`
        : phoneValue;
      const formattedAlamat =
        email?.trim() || kategori_produk?.trim()
          ? `${alamat?.trim() || '-'} | Email: ${email?.trim() || '-'} | Kategori: ${kategori_produk?.trim() || '-'}`
          : alamat?.trim() || null;

      const fallbackRes = await supabaseAdmin
        .from('suppliers')
        .insert([
          {
            nama_supplier: nama_supplier.trim(),
            kontak: formattedKontak || null,
            alamat: formattedAlamat,
          },
        ])
        .select()
        .single();

      data = fallbackRes.data;
      error = fallbackRes.error;
    }

    if (error || !data) {
      console.error('Error creating supplier:', error);
      return NextResponse.json(
        { error: 'Gagal menambahkan pemasok: ' + (error?.message || 'Unknown error') },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Pemasok berhasil ditambahkan',
      supplier: parseSupplierRecord(data),
    });
  } catch (error) {
    console.error('Error in suppliers POST:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Update supplier
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, nama_supplier, pic, telepon, kontak, email, alamat, kategori_produk } = body;

    if (!id || !nama_supplier?.trim()) {
      return NextResponse.json(
        { error: 'ID dan nama pemasok wajib diisi' },
        { status: 400 }
      );
    }

    const phoneValue = (telepon || kontak || '').trim();

    let { data, error } = await supabaseAdmin
      .from('suppliers')
      .update({
        nama_supplier: nama_supplier.trim(),
        kontak: phoneValue || null,
        alamat: alamat?.trim() || null,
        pic: pic?.trim() || null,
        telepon: phoneValue || null,
        email: email?.trim() || null,
        kategori_produk: kategori_produk?.trim() || null,
      })
      .eq('id', Number(id))
      .select()
      .single();

    if (error && (error.message?.includes('column') || error.code === 'PGRST204')) {
      const formattedKontak = pic?.trim()
        ? `${phoneValue} (PIC: ${pic.trim()})`
        : phoneValue;
      const formattedAlamat =
        email?.trim() || kategori_produk?.trim()
          ? `${alamat?.trim() || '-'} | Email: ${email?.trim() || '-'} | Kategori: ${kategori_produk?.trim() || '-'}`
          : alamat?.trim() || null;

      const fallbackRes = await supabaseAdmin
        .from('suppliers')
        .update({
          nama_supplier: nama_supplier.trim(),
          kontak: formattedKontak || null,
          alamat: formattedAlamat,
        })
        .eq('id', Number(id))
        .select()
        .single();

      data = fallbackRes.data;
      error = fallbackRes.error;
    }

    if (error || !data) {
      console.error('Error updating supplier:', error);
      return NextResponse.json(
        { error: 'Gagal memperbarui pemasok: ' + (error?.message || 'Unknown error') },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Data pemasok berhasil diperbarui',
      supplier: parseSupplierRecord(data),
    });
  } catch (error) {
    console.error('Error in suppliers PUT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE - Delete supplier
export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { error: 'ID pemasok wajib disertakan' },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from('suppliers')
      .delete()
      .eq('id', Number(id));

    if (error) {
      console.error('Error deleting supplier:', error);
      return NextResponse.json(
        { error: 'Pemasok tidak dapat dihapus karena masih terhubung dengan data PO' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Pemasok berhasil dihapus',
    });
  } catch (error) {
    console.error('Error in suppliers DELETE:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

