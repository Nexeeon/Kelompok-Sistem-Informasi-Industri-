# NEXATECH ERP - Deployment Guide

## 📋 Pre-Deployment Checklist

### Environment Variables
Buat file `.env.local` untuk production:

```env
# Database (untuk production gunakan PostgreSQL/MySQL)
DATABASE_URL=postgresql://user:password@host:port/nexatech

# Session Secret
SESSION_SECRET=your-super-secret-key-here

# Node Environment
NODE_ENV=production

# Next.js
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

### Dependencies
Pastikan semua dependencies production terinstall:
```bash
npm ci --only=production
```

---

## 🚀 Deployment Options

### Option 1: Vercel (Recommended untuk Next.js)

1. **Install Vercel CLI**
   ```bash
   npm i -g vercel
   ```

2. **Login ke Vercel**
   ```bash
   vercel login
   ```

3. **Deploy**
   ```bash
   vercel --prod
   ```

4. **Configure Database**
   - Gunakan Vercel Postgres atau external PostgreSQL
   - Set environment variables di Vercel dashboard
   - Run migration script setelah deployment

### Option 2: Docker

**Dockerfile**
```dockerfile
FROM node:18-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package*.json ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
ENV PORT 3000
CMD ["node", "server.js"]
```

**docker-compose.yml**
```yaml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://postgres:password@db:5432/nexatech
    depends_on:
      - db
  
  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: nexatech
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

**Deploy dengan Docker**
```bash
docker-compose up -d
```

### Option 3: Traditional VPS (Ubuntu/Debian)

1. **Setup Server**
   ```bash
   # Update system
   sudo apt update && sudo apt upgrade -y
   
   # Install Node.js 18
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt install -y nodejs
   
   # Install PM2
   sudo npm install -g pm2
   ```

2. **Clone & Build**
   ```bash
   git clone <repository-url> nexatech-erp
   cd nexatech-erp
   npm ci
   npm run build
   ```

3. **Setup PM2**
   ```bash
   pm2 start npm --name "nexatech-erp" -- start
   pm2 save
   pm2 startup
   ```

4. **Setup Nginx**
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

   ```bash
   sudo systemctl restart nginx
   ```

---

## 🗄️ Database Migration

### Dari SQLite ke PostgreSQL/MySQL

1. **Install Database Adapter**
   ```bash
   # PostgreSQL
   npm install pg
   
   # MySQL
   npm install mysql2
   ```

2. **Update `lib/db.ts`**
   - Ganti better-sqlite3 dengan pg/mysql2
   - Update connection string
   - Sesuaikan SQL syntax jika perlu

3. **Run Migration**
   ```bash
   npm run db:init
   ```

---

## 🔒 Security Checklist

### Production Security

- [ ] Ganti password default semua akun
- [ ] Implement JWT/session authentication yang proper
- [ ] Enable HTTPS/SSL
- [ ] Set secure headers (helmet.js)
- [ ] Implement rate limiting
- [ ] Enable CORS dengan whitelist domain
- [ ] Sanitize user inputs
- [ ] Implement SQL injection protection
- [ ] Add CSRF protection
- [ ] Regular security updates

### Environment Variables
```env
# NEVER commit these to git!
DATABASE_URL=
SESSION_SECRET=
JWT_SECRET=
ADMIN_EMAIL=
ADMIN_PASSWORD=
```

---

## 📊 Monitoring & Logging

### Recommended Tools

1. **Application Monitoring**
   - Vercel Analytics (jika deploy di Vercel)
   - New Relic
   - Datadog
   - Sentry (error tracking)

2. **Database Monitoring**
   - PostgreSQL: pgAdmin, pganalyze
   - MySQL: phpMyAdmin, MySQL Workbench

3. **Server Monitoring**
   - PM2 Monitoring (untuk VPS)
   - Netdata
   - Prometheus + Grafana

### Logging Setup
```javascript
// lib/logger.ts
import winston from 'winston';

export const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple(),
  }));
}
```

---

## 🔄 Backup Strategy

### Database Backup

**PostgreSQL**
```bash
# Daily backup
pg_dump nexatech > backup_$(date +%Y%m%d).sql

# Automated with cron
0 2 * * * pg_dump nexatech > /backups/nexatech_$(date +\%Y\%m\%d).sql
```

**MySQL**
```bash
# Daily backup
mysqldump -u root -p nexatech > backup_$(date +%Y%m%d).sql
```

### Application Backup
```bash
# Backup entire application
tar -czf nexatech_app_$(date +%Y%m%d).tar.gz /path/to/nexatech-erp
```

---

## 🚦 Performance Optimization

### Next.js Optimization

1. **Enable Image Optimization**
   ```javascript
   // next.config.ts
   module.exports = {
     images: {
       domains: ['your-cdn-domain.com'],
       formats: ['image/avif', 'image/webp'],
     },
   };
   ```

2. **Enable Compression**
   ```bash
   npm install compression
   ```

3. **Database Connection Pooling**
   ```javascript
   // lib/db.ts
   const pool = new Pool({
     max: 20,
     idleTimeoutMillis: 30000,
     connectionTimeoutMillis: 2000,
   });
   ```

### Caching Strategy

1. **API Route Caching**
   ```javascript
   export const revalidate = 60; // Revalidate every 60 seconds
   ```

2. **Redis Caching** (Optional)
   ```bash
   npm install redis
   ```

---

## 📈 Scaling Considerations

### Horizontal Scaling

1. **Load Balancer**
   - Nginx
   - HAProxy
   - Vercel (automatic)

2. **Database Replication**
   - Master-slave setup
   - Read replicas

3. **CDN**
   - Cloudflare
   - AWS CloudFront
   - Vercel Edge Network

### Vertical Scaling

1. **Server Resources**
   - Increase RAM (database intensive)
   - More CPU cores (concurrent requests)

2. **Database Optimization**
   - Indexes on frequently queried columns
   - Query optimization
   - Connection pooling

---

## 🧪 Testing Before Deployment

```bash
# Build test
npm run build

# Start production server locally
npm start

# Run tests (jika ada)
npm test

# Check for security vulnerabilities
npm audit

# TypeScript check
npx tsc --noEmit

# Lint check
npm run lint
```

---

## 📞 Post-Deployment

### Health Check Endpoint
Tambahkan health check endpoint:
```typescript
// app/api/health/route.ts
export async function GET() {
  return Response.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: 'connected', // check actual DB connection
  });
}
```

### Monitoring Checklist
- [ ] Application is accessible
- [ ] Database connection working
- [ ] All 4 role dashboards loading correctly
- [ ] Authentication working
- [ ] API endpoints responding
- [ ] No console errors
- [ ] SSL certificate valid
- [ ] Backup cron jobs running

---

## 🆘 Rollback Plan

```bash
# Vercel
vercel rollback

# Docker
docker-compose down
docker-compose up -d --build <previous-image-tag>

# PM2
pm2 stop nexatech-erp
cd /previous/version
npm start
pm2 restart nexatech-erp
```

---

**Production Deployment Complete! 🎉**

Monitor aplikasi untuk 24-48 jam pertama dan catat metrics:
- Response time
- Error rate  
- Database query performance
- User activity

Good luck dengan deployment! 🚀
