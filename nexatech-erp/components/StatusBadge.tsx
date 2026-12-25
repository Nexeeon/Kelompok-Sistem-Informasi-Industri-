interface StatusBadgeProps {
  status: string;
}

const STATUS_LABELS: Record<string, string> = {
  MENUNGGU_PEMBAYARAN: 'MENUNGGU PEMBAYARAN',
  DIBAYAR_MENUNGGU_KONFIRMASI: 'DIBAYAR (MENUNGGU KONFIRMASI)',
  REVISI_PEMBAYARAN: 'REVISI PEMBAYARAN',
  SUDAH_TERBAYAR: 'SUDAH TERBAYAR',
  LUNAS: 'SUDAH TERBAYAR',
  PENGEMBALIAN_DANA: 'PENGEMBALIAN DANA',
  PERLU_PENGEMBALIAN: 'PERLU PENGEMBALIAN',
  MENUNGGU_RESPON_PEMASOK: 'MENUNGGU RESPON PEMASOK',
  PENGIRIMAN_ULANG: 'PENGIRIMAN ULANG',
  REFUND_DITERIMA_MANAJER: 'REFUND DITERIMA MANAJER',
  DITOLAK: 'DITOLAK',
  SIAP_DITERIMA_GUDANG: 'SIAP DITERIMA GUDANG',
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  const getBadgeClass = () => {
    const upper = status.toUpperCase();
    const statusLower = status.toLowerCase();

    // Monochrome badges for new Invoice & Restock states
    if (upper === 'LUNAS' || upper === 'SUDAH_TERBAYAR')
      return 'bg-neutral-900 text-white border border-neutral-900';
    if (upper === 'DIBAYAR_MENUNGGU_KONFIRMASI')
      return 'bg-neutral-700 text-white border border-neutral-700';
    if (upper === 'MENUNGGU_PEMBAYARAN')
      return 'bg-white text-neutral-800 border border-dashed border-neutral-500';
    if (upper === 'REVISI_PEMBAYARAN' || upper === 'DITOLAK' || upper === 'PENGEMBALIAN_DANA' || upper === 'PERLU_PENGEMBALIAN')
      return 'bg-neutral-200 text-neutral-900 border border-neutral-500';
    if (upper === 'REFUND_DITERIMA_MANAJER')
      return 'bg-neutral-900 text-white border border-neutral-900';
    if (upper === 'MENUNGGU_RESPON_PEMASOK' || upper === 'PENGIRIMAN_ULANG')
      return 'bg-neutral-100 text-neutral-800 border border-neutral-400';
      return 'bg-neutral-100 text-neutral-900 border-2 border-neutral-900 font-semibold';
    if (upper === 'SIAP_DITERIMA_GUDANG')
      return 'bg-neutral-800 text-white border border-neutral-800';

    if (statusLower.includes('draft')) return 'badge-draft';
    if (
      statusLower.includes('menunggu') ||
      statusLower.includes('terbatas') ||
      statusLower.includes('pending')
    )
      return 'badge-menunggu';
    if (statusLower.includes('diproses') || statusLower.includes('dikirim')) {
      return statusLower.includes('siap dikirim') ? 'badge-selesai' : 'badge-diproses';
    }
    if (
      statusLower.includes('selesai') ||
      statusLower.includes('tersedia') ||
      statusLower.includes('tiba di gudang')
    )
      return 'badge-selesai';
    if (
      statusLower.includes('dibatalkan') ||
      statusLower.includes('habis') ||
      statusLower.includes('kritis')
    )
      return 'badge-dibatalkan';
    if (statusLower.includes('lunas')) return 'badge-lunas';
    if (statusLower.includes('ditolak')) return 'badge-ditolak';

    return 'badge-draft';
  };

  const displayLabel = STATUS_LABELS[status] || status;

  return <span className={`badge ${getBadgeClass()}`}>{displayLabel}</span>;
}
