'use client';

import InvoiceManagementView from '@/components/InvoiceManagementView';

export default function ManajerInvoicePage() {
  return (
    <InvoiceManagementView
      requiredAny={['approval.restock', 'approval.pembayaran']}
      title="Invoice & Konfirmasi Pembayaran"
      subtitle="Pantau invoice terotorisasi, periksa bukti bayar Admin, dan konfirmasi status LUNAS"
    />
  );
}

