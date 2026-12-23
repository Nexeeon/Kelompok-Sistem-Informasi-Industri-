'use client';

import InvoiceManagementView from '@/components/InvoiceManagementView';

export default function AdminInvoicePage() {
  return (
    <InvoiceManagementView
      requiredAny={['admin.pengadaan', 'admin.bayar_invoice']}
      title="Invoice & Pembayaran Pengadaan"
      subtitle="Lihat atau cetak invoice resmi dari Manajer dan unggah bukti pembayaran ke pemasok"
    />
  );
}

