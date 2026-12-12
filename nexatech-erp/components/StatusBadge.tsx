interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const getBadgeClass = () => {
    const statusLower = status.toLowerCase();
    
    if (statusLower.includes('draft')) return 'badge-draft';
    if (statusLower.includes('menunggu') || statusLower.includes('terbatas') || statusLower.includes('pending')) return 'badge-menunggu';
    if (statusLower.includes('diproses') || statusLower.includes('dikirim')) {
      return statusLower.includes('siap dikirim') ? 'badge-selesai' : 'badge-diproses';
    }
    if (statusLower.includes('selesai') || statusLower.includes('tersedia') || statusLower.includes('tiba di gudang')) return 'badge-selesai';
    if (statusLower.includes('dibatalkan') || statusLower.includes('habis') || statusLower.includes('kritis')) return 'badge-dibatalkan';
    if (statusLower.includes('lunas')) return 'badge-lunas';
    if (statusLower.includes('ditolak')) return 'badge-ditolak';
    
    return 'badge-draft';
  };

  return <span className={`badge ${getBadgeClass()}`}>{status}</span>;
}
