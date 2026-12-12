'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

interface User {
  id: number;
  nama: string;
  role: string;
}

interface Product {
  id: number;
  sku: string;
  nama_produk: string;
  kategori: string;
  harga: number;
  stok: number;
}

interface OrderItem {
  product_id: number;
  product_name: string;
  qty: number;
  harga_satuan: number;
  subtotal: number;
}

export default function BuatPesananPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Customer data
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  // Order items
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<number | ''>('');
  const [qty, setQty] = useState<number>(1);

  // Alert
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      router.push('/');
      return;
    }

    const parsedUser = JSON.parse(userData);
    if (parsedUser.role !== 'sales') {
      router.push('/');
      return;
    }

    setUser(parsedUser);
    fetchProducts();
  }, [router]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/products');
      const data = await response.json();
      setProducts(data.products || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  const addItem = () => {
    if (!selectedProduct || qty <= 0) {
      setAlert({ type: 'error', message: 'Pilih produk dan masukkan jumlah yang valid' });
      return;
    }

    const product = products.find(p => p.id === Number(selectedProduct));
    if (!product) {
      setAlert({ type: 'error', message: 'Produk tidak ditemukan' });
      return;
    }

    if (qty > product.stok) {
      setAlert({ type: 'error', message: `Stok tidak mencukupi. Tersedia: ${product.stok}` });
      return;
    }

    // Check if product already in items
    const existingIndex = orderItems.findIndex(item => item.product_id === product.id);
    if (existingIndex >= 0) {
      const newItems = [...orderItems];
      newItems[existingIndex].qty += qty;
      newItems[existingIndex].subtotal = newItems[existingIndex].qty * product.harga;
      setOrderItems(newItems);
    } else {
      setOrderItems([
        ...orderItems,
        {
          product_id: product.id,
          product_name: product.nama_produk,
          qty: qty,
          harga_satuan: product.harga,
          subtotal: qty * product.harga
        }
      ]);
    }

    setSelectedProduct('');
    setQty(1);
    setAlert(null);
  };

  const removeItem = (productId: number) => {
    setOrderItems(orderItems.filter(item => item.product_id !== productId));
  };

  const getTotalHarga = () => {
    return orderItems.reduce((sum, item) => sum + item.subtotal, 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!customerName || !customerPhone || !customerEmail) {
      setAlert({ type: 'error', message: 'Data pelanggan harus dilengkapi' });
      return;
    }

    if (orderItems.length === 0) {
      setAlert({ type: 'error', message: 'Tambahkan minimal 1 produk ke pesanan' });
      return;
    }

    if (!user) return;

    setSubmitting(true);
    setAlert(null);

    try {
      const response = await fetch('/api/sales/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_data: {
            nama_pelanggan: customerName,
            telepon: customerPhone,
            email: customerEmail,
            alamat: customerAddress
          },
          items: orderItems.map(item => ({
            product_id: item.product_id,
            qty: item.qty,
            harga_satuan: item.harga_satuan
          })),
          sales_id: user.id,
          total_harga: getTotalHarga()
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Gagal membuat pesanan');
      }

      setAlert({ 
        type: 'success', 
        message: `Pesanan ${result.order.no_pesanan} berhasil dibuat!` 
      });

      // Reset form
      setTimeout(() => {
        router.push('/sales/pesanan');
      }, 2000);

    } catch (error: any) {
      setAlert({ type: 'error', message: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const menuItems = [
    { label: 'Dashboard', path: '/sales/dashboard' },
    { label: '+ Buat Pesanan', path: '/sales/buat-pesanan' },
    { label: 'Pesanan Penjualan', path: '/sales/pesanan' },
    { label: 'Data Pelanggan', path: '/sales/pelanggan' },
    { label: 'Cek Ketersediaan Stok', path: '/sales/cek-stok' },
  ];

  return (
    <div className="min-h-screen bg-nexatech-bg flex">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="flex-1 ml-64">
        <div className="p-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-nexatech-text">Buat Pesanan Baru</h1>
            <p className="text-nexatech-text-muted mt-2">Tambahkan pesanan pelanggan baru</p>
          </div>

          {/* Alert */}
          {alert && (
            <div className={`mb-6 p-4 rounded-lg border ${
              alert.type === 'success' 
                ? 'bg-green-50 border-green-200 text-green-800' 
                : 'bg-red-50 border-red-200 text-red-800'
            }`}>
              {alert.message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Customer Data */}
            <div className="card">
              <h2 className="text-xl font-bold mb-4">Data Pelanggan</h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Nama Pelanggan *</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="input w-full"
                    placeholder="Nama lengkap pelanggan"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">No. Telepon *</label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="input w-full"
                    placeholder="08xx xxxx xxxx"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Email *</label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="input w-full"
                    placeholder="email@example.com"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Alamat</label>
                  <input
                    type="text"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    className="input w-full"
                    placeholder="Alamat lengkap (optional)"
                  />
                </div>
              </div>
            </div>

            {/* Add Product */}
            <div className="card">
              <h2 className="text-xl font-bold mb-4">Tambah Produk</h2>
              <div className="flex gap-4 items-end">
                <div className="flex-1">
                  <label className="block text-sm font-medium mb-1">Pilih Produk</label>
                  <select
                    value={selectedProduct}
                    onChange={(e) => setSelectedProduct(Number(e.target.value) || '')}
                    className="input w-full"
                  >
                    <option value="">-- Pilih Produk --</option>
                    {products.map(product => (
                      <option key={product.id} value={product.id}>
                        {product.nama_produk} - Stok: {product.stok} - Rp {product.harga.toLocaleString()}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-32">
                  <label className="block text-sm font-medium mb-1">Jumlah</label>
                  <input
                    type="number"
                    min="1"
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="input w-full"
                  />
                </div>
                <button
                  type="button"
                  onClick={addItem}
                  className="btn btn-secondary"
                  disabled={loading}
                >
                  Tambah
                </button>
              </div>
            </div>

            {/* Order Items */}
            {orderItems.length > 0 && (
              <div className="card">
                <h2 className="text-xl font-bold mb-4">Daftar Pesanan</h2>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-nexatech-border">
                        <th className="text-left py-3 px-4">Produk</th>
                        <th className="text-right py-3 px-4">Harga Satuan</th>
                        <th className="text-center py-3 px-4">Qty</th>
                        <th className="text-right py-3 px-4">Subtotal</th>
                        <th className="text-center py-3 px-4">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderItems.map((item) => (
                        <tr key={item.product_id} className="border-b border-nexatech-border">
                          <td className="py-3 px-4">{item.product_name}</td>
                          <td className="text-right py-3 px-4">
                            Rp {item.harga_satuan.toLocaleString()}
                          </td>
                          <td className="text-center py-3 px-4">{item.qty}</td>
                          <td className="text-right py-3 px-4">
                            Rp {item.subtotal.toLocaleString()}
                          </td>
                          <td className="text-center py-3 px-4">
                            <button
                              type="button"
                              onClick={() => removeItem(item.product_id)}
                              className="text-red-600 hover:text-red-800 text-sm"
                            >
                              Hapus
                            </button>
                          </td>
                        </tr>
                      ))}
                      <tr className="font-bold">
                        <td colSpan={3} className="text-right py-3 px-4">Total:</td>
                        <td className="text-right py-3 px-4">
                          Rp {getTotalHarga().toLocaleString()}
                        </td>
                        <td></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Submit */}
            <div className="flex justify-end gap-4">
              <button
                type="button"
                onClick={() => router.back()}
                className="btn btn-secondary"
                disabled={submitting}
              >
                Batal
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || orderItems.length === 0}
              >
                {submitting ? 'Menyimpan...' : 'Buat Pesanan'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
