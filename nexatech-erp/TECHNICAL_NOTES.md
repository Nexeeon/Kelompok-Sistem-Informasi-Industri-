# NEXATECH ERP - Technical Notes

## 🏗️ Architecture Overview

### Tech Stack
- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 3.4
- **Database**: SQLite (better-sqlite3) - dapat diganti dengan PostgreSQL/MySQL
- **Authentication**: bcryptjs (hash passwords)
- **State Management**: React useState + localStorage
- **Charts**: Recharts 2.15 (placeholder untuk visualisasi data)

---

## 📂 Project Structure Explained

### `/app` Directory (Next.js App Router)

```
app/
├── api/                        # Backend API Routes (Server-side)
│   ├── auth/login/route.ts    # POST /api/auth/login
│   ├── manajer/
│   │   ├── dashboard/route.ts # GET /api/manajer/dashboard
│   │   └── verifikasi/route.ts# POST /api/manajer/verifikasi
│   ├── admin/dashboard/       # GET /api/admin/dashboard
│   ├── sales/
│   │   ├── dashboard/         # GET /api/sales/dashboard
│   │   └── search-product/    # GET /api/sales/search-product
│   └── gudang/
│       ├── dashboard/         # GET /api/gudang/dashboard
│       ├── process-packing/   # POST /api/gudang/process-packing
│       └── verify-arrival/    # POST /api/gudang/verify-arrival
│
├── manajer/dashboard/page.tsx # UI: Manajer Dashboard (Client Component)
├── admin/dashboard/page.tsx   # UI: Admin Dashboard (Client Component)
├── sales/dashboard/page.tsx   # UI: Sales Dashboard (Client Component)
├── gudang/dashboard/page.tsx  # UI: Gudang Dashboard (Client Component)
├── page.tsx                   # UI: Login Page (Client Component)
├── layout.tsx                 # Root Layout (Server Component)
└── globals.css                # Global Styles + Custom Classes
```

**Convention:**
- `page.tsx` = Page component (URL endpoint)
- `layout.tsx` = Layout wrapper
- `route.ts` = API endpoint handler

---

## 🗄️ Database Schema Details

### ERD (Entity Relationship Diagram)

```
users (1) ----< (n) sales_orders
users (1) ----< (n) restock_orders (requested_by)
users (1) ----< (n) restock_orders (approved_by)
users (1) ----< (n) stock_logs

customers (1) ----< (n) sales_orders

products (1) ----< (n) sales_order_items
products (1) ----< (n) restock_orders
products (1) ----< (n) stock_logs

suppliers (1) ----< (n) restock_orders

sales_orders (1) ----< (n) sales_order_items
```

### Indexes (Automatically created on PRIMARY KEY & UNIQUE)

**Recommended Additional Indexes untuk Production:**
```sql
CREATE INDEX idx_sales_orders_status ON sales_orders(status);
CREATE INDEX idx_sales_orders_tanggal ON sales_orders(tanggal);
CREATE INDEX idx_restock_orders_status ON restock_orders(status_pembayaran, status_pengiriman);
CREATE INDEX idx_products_stok ON products(stok, stok_minimum);
CREATE INDEX idx_stock_logs_created ON stock_logs(created_at);
```

---

## 🔐 Authentication Flow

### Current Implementation (Simple)
```
1. User submits email + password
2. API checks user in database
3. bcrypt.compare(password, hashedPassword)
4. If valid: return user data (without password)
5. Store user in localStorage
6. Redirect based on role
```

### Recommended for Production (JWT/Session)
```typescript
// lib/auth.ts
import jwt from 'jsonwebtoken';

export function generateToken(userId: number, role: string) {
  return jwt.sign(
    { userId, role },
    process.env.JWT_SECRET!,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token: string) {
  return jwt.verify(token, process.env.JWT_SECRET!);
}

// Middleware untuk protected routes
export async function requireAuth(request: Request) {
  const token = request.headers.get('Authorization')?.replace('Bearer ', '');
  if (!token) throw new Error('Unauthorized');
  return verifyToken(token);
}
```

---

## 🔄 Data Flow Examples

### Example 1: Process Packing (Gudang)

**Client Side (gudang/dashboard/page.tsx):**
```typescript
const handleProcessPacking = async (orderId: number) => {
  const response = await fetch('/api/gudang/process-packing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, userId: user.id }),
  });
  
  if (response.ok) {
    fetchDashboardData(); // Refresh data
  }
};
```

**Server Side (api/gudang/process-packing/route.ts):**
```typescript
export async function POST(request: NextRequest) {
  const { orderId, userId } = await request.json();
  
  // Get order items
  const items = db.prepare('SELECT product_id, qty FROM sales_order_items WHERE sales_order_id = ?').all(orderId);
  
  // Update stock for each item
  for (const item of items) {
    db.prepare('UPDATE products SET stok = stok - ? WHERE id = ?').run(item.qty, item.product_id);
    
    // Log stock movement
    db.prepare('INSERT INTO stock_logs (...) VALUES (...)').run(...);
  }
  
  // Update order status
  db.prepare('UPDATE sales_orders SET status = ? WHERE id = ?').run('Siap Dikirim', orderId);
  
  return NextResponse.json({ success: true });
}
```

**Database Changes:**
1. `products.stok` decreases
2. `stock_logs` new record (Keluar)
3. `sales_orders.status` = "Siap Dikirim"

---

## 🎨 Tailwind Custom Classes

### Design System Classes (globals.css)

```css
/* Cards */
.card → bg-white, border, rounded-lg, padding

/* Buttons */
.btn-primary → black background, white text, hover effect
.btn-secondary → white background, border, hover effect

/* Tables */
.table-container → responsive overflow wrapper
.table → full table styling
.table thead → header styling
.table td → cell styling

/* Badges */
.badge → base badge style
.badge-draft → gray badge
.badge-menunggu → yellow badge
.badge-diproses → blue badge
.badge-selesai → green badge
.badge-dibatalkan → red badge
.badge-lunas → black badge
.badge-ditolak → gray badge

/* KPI Cards */
.kpi-card → card for KPI display
.kpi-title → small label text
.kpi-value → large bold number
```

**Usage:**
```tsx
<div className="card">
  <button className="btn-primary">Submit</button>
  <span className="badge badge-selesai">Selesai</span>
</div>
```

---

## 🧩 Component Patterns

### Reusable Component: KPICard
```typescript
interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
}

export default function KPICard({ title, value, subtitle }: KPICardProps) {
  return (
    <div className="kpi-card">
      <p className="kpi-title">{title}</p>
      <p className="kpi-value">{value}</p>
      {subtitle && <p className="text-xs text-nexatech-text-muted mt-1">{subtitle}</p>}
    </div>
  );
}
```

### Usage Pattern:
```tsx
<KPICard 
  title="Total Penjualan Bulan Ini"
  value={`Rp ${totalSales.toLocaleString('id-ID')}`}
  subtitle="Januari 2026"
/>
```

---

## 🔍 Database Query Patterns

### Pattern 1: Simple SELECT
```typescript
const products = db.prepare('SELECT * FROM products WHERE stok <= stok_minimum').all();
```

### Pattern 2: JOIN Query
```typescript
const orders = db.prepare(`
  SELECT 
    so.id,
    so.no_pesanan,
    c.nama_pelanggan,
    so.total_harga,
    so.status
  FROM sales_orders so
  JOIN customers c ON so.customer_id = c.id
  WHERE so.status = ?
`).all('Menunggu Gudang');
```

### Pattern 3: Aggregation
```typescript
const totalSales = db.prepare(`
  SELECT COALESCE(SUM(total_harga), 0) as total
  FROM sales_orders
  WHERE strftime('%Y-%m', tanggal) = strftime('%Y-%m', 'now')
  AND status IN ('Selesai', 'Siap Dikirim')
`).get() as { total: number };
```

### Pattern 4: Transaction (Implicit in better-sqlite3)
```typescript
// All statements in a function run in a transaction
function processOrder(orderId: number) {
  const updateOrder = db.prepare('UPDATE sales_orders SET status = ? WHERE id = ?');
  const updateStock = db.prepare('UPDATE products SET stok = stok - ? WHERE id = ?');
  
  updateOrder.run('Siap Dikirim', orderId);
  updateStock.run(5, 1);
  
  // If any fails, all rolled back
}
```

---

## 🚀 Performance Considerations

### Current Setup (SQLite)
- **Good for:** 
  - Development
  - Testing
  - Demo
  - Small-scale deployments (< 1000 concurrent users)

- **Limitations:**
  - Single write at a time
  - No distributed setup
  - File-based (slower than in-memory databases)

### Migration to PostgreSQL/MySQL

**When to migrate:**
- Production deployment
- > 100 concurrent users
- Need for replication
- Distributed architecture

**Changes needed:**
```typescript
// From better-sqlite3
import Database from 'better-sqlite3';
const db = new Database('nexatech.db');

// To pg (PostgreSQL)
import { Pool } from 'pg';
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Update all queries from synchronous to async
// From: db.prepare('...').get()
// To: await pool.query('...')
```

---

## 🧪 Testing Strategies

### Unit Tests (Recommended)
```typescript
// __tests__/api/auth.test.ts
import { POST } from '@/app/api/auth/login/route';

describe('Auth API', () => {
  it('should return user on valid credentials', async () => {
    const request = new Request('http://localhost/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'winne@nexatech.id',
        password: 'password123',
      }),
    });
    
    const response = await POST(request);
    const data = await response.json();
    
    expect(data.user).toBeDefined();
    expect(data.user.role).toBe('manajer');
  });
});
```

### Integration Tests
```typescript
// Test full flow: Create order → Process packing → Check stock
describe('Order Processing Flow', () => {
  it('should decrease stock after packing', async () => {
    // 1. Get initial stock
    // 2. Create order
    // 3. Process packing
    // 4. Verify stock decreased
  });
});
```

---

## 🐛 Common Issues & Solutions

### Issue 1: "Cannot find module 'better-sqlite3'"
**Solution:**
```bash
npm install better-sqlite3
# If still error:
npm rebuild better-sqlite3
```

### Issue 2: Database locked
**Solution:**
- Close any DB browser tools
- Restart dev server
- Delete `.db-shm` and `.db-wal` files

### Issue 3: "localStorage is not defined"
**Solution:**
- Happening in server components
- Add `'use client'` directive
- Use only in client components

### Issue 4: CORS errors
**Solution:**
```typescript
// next.config.ts
module.exports = {
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
        ],
      },
    ];
  },
};
```

---

## 📚 Code Snippets Library

### Format Currency (Indonesia)
```typescript
const formatRupiah = (amount: number): string => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
};

// Usage: formatRupiah(7500000) → "Rp 7.500.000"
```

### Format Date (Indonesia)
```typescript
const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

// Usage: formatDate('2026-01-15') → "15 Januari 2026"
```

### Debounced Search
```typescript
useEffect(() => {
  const timer = setTimeout(() => {
    // Execute search
    handleSearch(query);
  }, 300);

  return () => clearTimeout(timer);
}, [query]);
```

---

## 🔧 Development Commands

```bash
# Install dependencies
npm install

# Initialize database
npm run db:init

# Start dev server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linter
npm run lint

# Type check
npx tsc --noEmit

# Install new dependency
npm install package-name

# Install dev dependency
npm install -D package-name

# Update dependencies
npm update

# Check outdated
npm outdated

# Security audit
npm audit
npm audit fix
```

---

## 📖 Useful Resources

### Next.js Documentation
- [App Router](https://nextjs.org/docs/app)
- [API Routes](https://nextjs.org/docs/app/building-your-application/routing/route-handlers)
- [Server & Client Components](https://nextjs.org/docs/app/building-your-application/rendering)

### Database
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- [SQL Tutorial](https://www.sqlitetutorial.net/)

### Tailwind CSS
- [Documentation](https://tailwindcss.com/docs)
- [Custom Configuration](https://tailwindcss.com/docs/configuration)

### TypeScript
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [React TypeScript Cheatsheet](https://react-typescript-cheatsheet.netlify.app/)

---

## 🎓 Key Learnings

1. **Next.js App Router** berbeda dengan Pages Router (file-based routing baru)
2. **Server vs Client Components** - understand when to use `'use client'`
3. **Database transactions** penting untuk data consistency
4. **TypeScript interfaces** membantu catch errors early
5. **Tailwind utility classes** faster than writing custom CSS
6. **Component reusability** saves development time
7. **API design** RESTful conventions
8. **Role-based access** security best practice

---

**Happy Coding! 🚀**

For questions or issues, refer to:
- README.md (overview)
- QUICKSTART.md (how to use)
- DEPLOYMENT.md (how to deploy)
- PROJECT_SUMMARY.md (what's implemented)
