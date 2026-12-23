import { supabaseAdmin } from '@/lib/supabase-admin';
import {
  ALLOWED_PAYMENT_PROOF_TYPES,
  ALLOWED_PROOF_IMAGE_TYPES,
  MAX_UPLOAD_BYTES,
  PAYMENT_PROOFS_BUCKET,
  sanitizeStorageFilename,
  WAREHOUSE_PROOFS_BUCKET,
} from '@/lib/storage';

async function ensureBucketExists(
  bucketName: string,
  allowedMimeTypes: readonly string[]
): Promise<void> {
  const { data: buckets, error: listErr } = await supabaseAdmin.storage.listBuckets();
  if (listErr) {
    throw new Error(`Gagal memeriksa bucket Storage "${bucketName}": ${listErr.message}`);
  }

  const exists = (buckets || []).some((b) => b.name === bucketName || b.id === bucketName);
  if (exists) return;

  const { error: createErr } = await supabaseAdmin.storage.createBucket(bucketName, {
    public: true,
    fileSizeLimit: MAX_UPLOAD_BYTES,
    allowedMimeTypes: [...allowedMimeTypes],
  });

  if (createErr && !createErr.message?.toLowerCase().includes('already exists')) {
    throw new Error(
      `Bucket "${bucketName}" belum tersedia dan gagal dibuat otomatis: ${createErr.message}. Jalankan migrasi SQL di Supabase.`
    );
  }
}

export async function uploadFileToSupabaseStorage(params: {
  bucket: typeof WAREHOUSE_PROOFS_BUCKET | typeof PAYMENT_PROOFS_BUCKET;
  pathPrefix: string;
  file: File;
}): Promise<{ publicUrl: string; filePath: string }> {
  const allowedTypes =
    params.bucket === WAREHOUSE_PROOFS_BUCKET
      ? ALLOWED_PROOF_IMAGE_TYPES
      : ALLOWED_PAYMENT_PROOF_TYPES;

  if (!allowedTypes.includes(params.file.type as any)) {
    throw new Error(
      params.bucket === WAREHOUSE_PROOFS_BUCKET
        ? 'Format file tidak didukung. Gunakan JPG, PNG, atau WEBP.'
        : 'Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.'
    );
  }

  if (params.file.size <= 0 || params.file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file tidak valid atau melebihi batas maksimal 5 MB.');
  }

  await ensureBucketExists(params.bucket, allowedTypes);

  const safeName = sanitizeStorageFilename(params.file.name || 'upload');
  const filePath = `${params.pathPrefix}-${Date.now()}-${safeName}`;
  const arrayBuffer = await params.file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const { error: uploadError } = await supabaseAdmin.storage
    .from(params.bucket)
    .upload(filePath, buffer, {
      contentType: params.file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Gagal mengunggah file ke Supabase Storage: ${uploadError.message}`);
  }

  const { data: urlData } = supabaseAdmin.storage
    .from(params.bucket)
    .getPublicUrl(filePath);

  if (!urlData?.publicUrl) {
    throw new Error('Gagal mendapatkan URL publik file dari Supabase Storage.');
  }

  return {
    publicUrl: urlData.publicUrl,
    filePath,
  };
}

