import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, recordAuditLog, requireActor } from '@/lib/api-auth';
import { WAREHOUSE_PROOFS_BUCKET } from '@/lib/storage';
import { uploadFileToSupabaseStorage } from '@/lib/storage-server';

export async function GET(request: NextRequest) {
  const auth = await requireActor(request, [
    'gudang.upload_bukti',
    'gudang.picking',
    'gudang.packing',
    'gudang.bukti_view',
    'sales.orders',
  ]);
  if ('errorResponse' in auth) return auth.errorResponse;

  const salesOrderId = Number(request.nextUrl.searchParams.get('salesOrderId'));
  if (!salesOrderId) {
    return NextResponse.json({ error: 'salesOrderId wajib diisi' }, { status: 400 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('order_fulfillment_proofs')
      .select('*')
      .eq('sales_order_id', salesOrderId)
      .order('created_at', { ascending: false });

    if (error) {
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        return NextResponse.json({ success: true, proofs: [] });
      }
      throw error;
    }

    return NextResponse.json({ success: true, proofs: data || [] });
  } catch (err) {
    console.error('Error fetching order proofs:', err);
    return NextResponse.json({ error: 'Gagal memuat bukti foto' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(request, [
    'gudang.upload_bukti',
    'gudang.picking',
    'gudang.packing',
  ]);
  if ('errorResponse' in auth) return auth.errorResponse;
  const { actor } = auth;

  try {
    const formData = await request.formData();
    const salesOrderId = Number(formData.get('salesOrderId'));
    const stageRaw = String(formData.get('stage') || '').toUpperCase().trim();
    const notes = String(formData.get('notes') || '').trim() || null;
    const file = formData.get('file');

    if (!salesOrderId) {
      return NextResponse.json({ error: 'ID pesanan wajib diisi' }, { status: 400 });
    }

    if (stageRaw !== 'PICKING' && stageRaw !== 'PACKING') {
      return NextResponse.json(
        { error: 'Tahap bukti harus berupa PICKING atau PACKING' },
        { status: 400 }
      );
    }

    const stage = stageRaw as 'PICKING' | 'PACKING';

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File foto bukti wajib dipilih' }, { status: 400 });
    }

    // Cek keberadaan pesanan
    const { data: order, error: orderErr } = await supabaseAdmin
      .from('sales_orders')
      .select('id, no_pesanan, status')
      .eq('id', salesOrderId)
      .single();

    if (orderErr || !order) {
      return NextResponse.json({ error: 'Pesanan penjualan tidak ditemukan' }, { status: 404 });
    }

    // Wajib berurutan: tidak boleh upload PACKING sebelum ada bukti PICKING
    if (stage === 'PACKING') {
      const { data: pickingProof } = await supabaseAdmin
        .from('order_fulfillment_proofs')
        .select('id')
        .eq('sales_order_id', salesOrderId)
        .eq('stage', 'PICKING')
        .eq('is_latest', true)
        .maybeSingle();

      if (!pickingProof) {
        return NextResponse.json(
          {
            error:
              'Tahap harus berurutan: unggah foto bukti PICKING terlebih dahulu sebelum mengunggah foto PACKING.',
          },
          { status: 400 }
        );
      }
    }

    const { publicUrl, filePath } = await uploadFileToSupabaseStorage({
      bucket: WAREHOUSE_PROOFS_BUCKET,
      pathPrefix: `orders/${salesOrderId}/${stage.toLowerCase()}`,
      file,
    });

    // Tandai bukti lama untuk stage ini sebagai is_latest = false (riwayat tetap tersimpan)
    await supabaseAdmin
      .from('order_fulfillment_proofs')
      .update({ is_latest: false })
      .eq('sales_order_id', salesOrderId)
      .eq('stage', stage)
      .eq('is_latest', true);

    const { data: createdProof, error: insertErr } = await supabaseAdmin
      .from('order_fulfillment_proofs')
      .insert([
        {
          sales_order_id: salesOrderId,
          stage,
          photo_url: publicUrl,
          file_path: filePath,
          notes,
          is_latest: true,
          uploaded_by: actor.id,
          uploaded_by_name: actor.nama,
        },
      ])
      .select('*')
      .single();

    if (insertErr || !createdProof) {
      if (insertErr?.code === '42P01' || insertErr?.message?.includes('does not exist')) {
        return NextResponse.json(
          {
            error:
              'Tabel order_fulfillment_proofs belum ada di Supabase. Jalankan migrasi supabase/migrations/20261223_revisi_dosen.sql terlebih dahulu.',
          },
          { status: 400 }
        );
      }
      throw insertErr || new Error('Gagal menyimpan metadata bukti foto');
    }

    const stageText = stage === 'PICKING' ? 'Picking' : 'Packing';

    // Kirim notifikasi otomatis ke Sales dan Admin
    await createAppNotifications([
      {
        targetRole: 'sales',
        title: `Bukti ${stageText} Tersedia: ${order.no_pesanan}`,
        message: `Petugas gudang (${actor.nama}) telah mengunggah foto bukti ${stageText.toLowerCase()} untuk pesanan ${order.no_pesanan}.`,
        referenceType: 'sales_order',
        referenceId: order.id,
      },
      {
        targetRole: 'admin',
        title: `Bukti ${stageText} Tersedia: ${order.no_pesanan}`,
        message: `Petugas gudang (${actor.nama}) telah mengunggah foto bukti ${stageText.toLowerCase()} untuk pesanan ${order.no_pesanan}.`,
        referenceType: 'sales_order',
        referenceId: order.id,
      },
    ]);

    await recordAuditLog({
      actorId: actor.id,
      actorName: actor.nama,
      actorRole: actor.role,
      action: `PROOF_${stage}_UPLOADED`,
      entityType: 'sales_order',
      entityId: order.id,
      metadata: {
        no_pesanan: order.no_pesanan,
        proof_id: createdProof.id,
        file_path: filePath,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Foto bukti ${stageText} untuk ${order.no_pesanan} berhasil diunggah & notifikasi dikirim ke Sales dan Admin.`,
      proof: createdProof,
    });
  } catch (err: any) {
    console.error('Error uploading fulfillment proof:', err);
    return NextResponse.json(
      { error: err?.message || 'Gagal mengunggah foto bukti gudang' },
      { status: 500 }
    );
  }
}

