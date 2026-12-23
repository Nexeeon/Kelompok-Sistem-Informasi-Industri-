export const WAREHOUSE_PROOFS_BUCKET = 'warehouse-proofs';
export const PAYMENT_PROOFS_BUCKET = 'payment-proofs';
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_PROOF_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_PAYMENT_PROOF_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export function validateProofImageFile(file: File): string | null {
  if (!ALLOWED_PROOF_IMAGE_TYPES.includes(file.type as any)) {
    return 'Format file tidak didukung. Gunakan foto berformat JPG, PNG, atau WEBP.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Ukuran file melebihi batas maksimal 5 MB.';
  }
  return null;
}

export function validatePaymentProofFile(file: File): string | null {
  if (!ALLOWED_PAYMENT_PROOF_TYPES.includes(file.type as any)) {
    return 'Format bukti pembayaran tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Ukuran file bukti pembayaran melebihi batas maksimal 5 MB.';
  }
  return null;
}

export function sanitizeStorageFilename(filename: string): string {
  const cleaned = filename
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '');
  return cleaned || 'file';
}

