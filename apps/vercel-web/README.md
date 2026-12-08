# PetHub Vercel Web

Frontend HTML/CSS/JavaScript PetHub yang dideploy ke Vercel. Backend memakai `apps/api` (NestJS + Prisma + PostgreSQL) yang dikompilasi ke `backend/dist` lalu dijalankan lewat Vercel Function `api/gateway.js`.

## Menjalankan lokal

```bash
npm ci --ignore-scripts          # dependensi vercel-web
npm run install:api              # dependensi apps/api
npm run build                    # compile apps/api -> backend/dist, salin aset -> public/
npm run dev                      # http://localhost:8768 (butuh DATABASE_URL di .env.local)
npm test                         # unit test apps/api
```

## Deploy Vercel

- Root Directory proyek Vercel: `apps/vercel-web`.
- "Include files outside the root directory in the Build Step" harus aktif (build membaca `../api`).
- Environment: `DATABASE_URL` (PostgreSQL/Neon).
- Admin pertama: `npm run admin:create-first` (tidak ada akun admin default).

## Endpoint yang dibuka gateway

`catalog/items|categories|subcategories`, `admin/auth`, `admin/users`, `feedcare/auth|orders|payments`, `cart`, `marketplace`, `health`, `status`.

- Akun member (`feedcare/auth`) dipakai untuk donasi FeedCare dan checkout marketplace. Keranjang tamu disimpan di `localStorage` lalu dipindah ke keranjang akun saat masuk.
- Bukti bayar dikirim sebagai data URL gambar terkompresi lewat `PATCH feedcare/payments/order/:id/proof` dan `PATCH marketplace/orders/:id/payment/proof` (filesystem Vercel tidak permanen). Upload multipart (`POST .../proof`, `catalog/items/upload-image`) diblokir di gateway.
- Frontend Vercel hanya menawarkan QRIS PetHub.id; transfer bank dan tarif kurir dari backend masih simulasi.
- Sebelum deploy, jalankan migrasi terbaru ke database (`20261203T0646_feedcare_member_auth`, `20261207T0405_marketplace_commerce`).
