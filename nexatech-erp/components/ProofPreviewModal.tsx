'use client';

import { OrderFulfillmentProof } from '@/lib/supabase';

interface ProofPreviewModalProps {
  proof: OrderFulfillmentProof | null;
  orderNumber?: string;
  onClose: () => void;
}

export default function ProofPreviewModal({
  proof,
  orderNumber,
  onClose,
}: ProofPreviewModalProps) {
  if (!proof) return null;

  const stageLabel =
    proof.stage === 'PICKING'
      ? 'Bukti Picking Gudang'
      : proof.stage === 'PACKING'
      ? 'Bukti Packing Gudang'
      : 'Bukti Penerimaan Barang';

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg border border-neutral-300 max-w-2xl w-full overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-nexatech-border bg-neutral-50 flex items-center justify-between">
          <div>
            <span className="inline-block px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-wider bg-neutral-900 text-white rounded">
              {proof.stage}
            </span>
            <h3 className="text-lg font-bold text-nexatech-text-primary mt-1">
              {stageLabel} {orderNumber ? `— ${orderNumber}` : ''}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-2xl leading-none text-nexatech-text-muted hover:text-nexatech-text-primary px-2"
            aria-label="Tutup modal"
          >
            ×
          </button>
        </div>

        {/* Image Preview */}
        <div className="p-6 bg-neutral-100 flex items-center justify-center max-h-[60vh] overflow-auto">
          <img
            src={proof.photo_url}
            alt={`${stageLabel} ${orderNumber || ''}`}
            className="max-h-[52vh] w-auto object-contain rounded border border-neutral-300 bg-white"
          />
        </div>

        {/* Metadata */}
        <div className="px-6 py-4 border-t border-nexatech-border bg-white space-y-2 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-nexatech-text-muted">Petugas Gudang</p>
              <p className="font-semibold text-nexatech-text-primary">{proof.uploaded_by_name}</p>
            </div>
            <div>
              <p className="text-xs text-nexatech-text-muted">Waktu Unggah</p>
              <p className="font-medium text-nexatech-text-primary">
                {new Date(proof.created_at).toLocaleString('id-ID')}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs text-nexatech-text-muted">Catatan Petugas</p>
            <p className="text-nexatech-text-secondary">
              {proof.notes?.trim() ? proof.notes : 'Tidak ada catatan tambahan.'}
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-nexatech-border">
            <a
              href={proof.photo_url}
              target="_blank"
              rel="noopener noreferrer"
              download
              className="btn-secondary text-xs px-4 py-2"
            >
              Unduh / Buka Resolusi Penuh
            </a>
            <button
              type="button"
              onClick={onClose}
              className="btn-primary text-xs px-5 py-2"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

