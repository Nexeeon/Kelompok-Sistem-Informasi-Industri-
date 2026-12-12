interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const getBadgeClass = () => {
    const statusLower = status.toLowerCase();
    
    if (statusLower.includes('draft')) return 'badge-draft';
    if (statusLower.includes('menunggu')) return 'badge-menunggu';
    if (statusLower.includes('diproses')) return 'badge-diproses';
    if (statusLower.includes('selesai') || statusLower.includes('siap dikirim')) return 'badge-selesai';
    if (statusLower.includes('dibatalkan')) return 'badge-dibatalkan';
    if (statusLower.includes('lunas')) return 'badge-lunas';
    if (statusLower.includes('ditolak')) return 'badge-ditolak';
    
    return 'badge-draft';
  };

  return <span className={`badge ${getBadgeClass()}`}>{status}</span>;
}
