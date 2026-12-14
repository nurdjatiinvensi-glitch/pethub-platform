# PetHub Platform

## Menjalankan secara lokal

Persyaratan: Node.js 20.9 atau lebih baru, npm, dan PostgreSQL 15 atau lebih
baru.

### 1. Siapkan database dan API

Buka PowerShell dari folder proyek ini:

```powershell
Set-Location apps\api
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Ubah `DATABASE_URL` di `apps\api\.env` agar sesuai dengan PostgreSQL lokal Anda,
misalnya:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/pethub"
```

Buat database `pethub` terlebih dahulu. Setelah itu jalankan migrasi berurutan
dan seed kategori/subkategori awal:

```powershell
Get-ChildItem .\migrations\app -Directory |
  Where-Object { Test-Path (Join-Path $_.FullName 'migration.ts') } |
  Sort-Object Name |
  ForEach-Object { npx tsx (Join-Path $_.FullName 'migration.ts') }

node .\scripts\seed-catalog.mjs
npm run start:dev
```

API berjalan di `http://localhost:3002`.

### 2. Jalankan web

Buka terminal PowerShell kedua dari folder proyek:

```powershell
Set-Location apps\web
npm ci
$env:NEXT_PUBLIC_API_URL = "http://localhost:3002"
npm run dev
```

Buka `http://localhost:3000`. Halaman FeedCare ada di `/feedcare`; katalog item
dan manajemen stok ada bersama di `/admin/items`.

## Batas fitur saat ini

- FeedCare menampilkan produk aktif bertipe `PRODUCT` yang dimiliki PetHub.
  Item toko tidak dapat masuk ke katalog FeedCare; tidak ada lagi pilihan
  “Tampilkan di FeedCare” pada formulir item.
- Pembayaran FeedCare memiliki batas 10 menit. Payment yang masih `PENDING`
  atau `REJECTED` setelah batas waktu menjadi `FAILED`, order ikut `FAILED`,
  dan stok dikembalikan. Jika bukti sudah dikirim (`VERIFYING`), order menunggu
  verifikasi admin; payment yang ditolak mendapat 10 menit lagi untuk mencoba.
  API mengecek kedaluwarsa tiap 30 detik dan saat mulai; jika API mati, order
  kedaluwarsa diproses saat API aktif kembali.
- Proyek ini belum memiliki autentikasi atau model akun/role umum. Pemisahan
  user internal dan pembeli, serta batas satu toko per pembeli, belum
  diberlakukan dan merupakan pekerjaan untuk tahap marketplace berikutnya.
- Karena belum ada autentikasi, halaman admin jangan dianggap sebagai area
  aman untuk deployment publik.
