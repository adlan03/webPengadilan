# Panduan Hosting Database MySQL — Videotron PTSP PN Sungguminasa

## 1. Import Query Database (`schema.sql`)
1. Buat database MySQL baru di server klien / cPanel / phpMyAdmin (misal: `videotron_ptsp`).
2. Buka tab **Import** di phpMyAdmin (atau jalankan lewat terminal):
   ```bash
   mysql -u root -p videotron_ptsp < backend/database/schema.sql
   ```
   *(Jika menggunakan shared hosting seperti cPanel yang melarang perintah `CREATE DATABASE`, hapus 5 baris pertama `CREATE DATABASE` & `USE` di `schema.sql` lalu import ke database yang sudah dibuat di cPanel).*
3. Pastikan ke-6 tabel berikut berhasil terbentuk:
   - `settings` — pengaturan header, logo, background, dan maklumat pelayanan
   - `frames` — data Meja 1–5 (inti), Meja 6 (Posbakum), Meja 7 (Bank BNI), & meja kustom
   - `frame_gallery` — seluruh foto poster & video galeri per meja
   - `tickets` — antrean aktif & riwayat pendaftar (nama, WhatsApp, swafoto, waktu panggil, waktu mulai/selesai, durasi)
   - `service_logs` — arsip riwayat pelayanan permanen (tidak terhapus saat antrean harian di-reset)
   - `media_uploads` — arsip riwayat seluruh gambar, video galeri, & swafoto yang diunggah

## 2. Konfigurasi Koneksi (`backend/.env`)
Salin `backend/.env.example` menjadi `backend/.env` lalu sesuaikan dengan kredensial hosting klien:
```env
PORT=3000
HOST=0.0.0.0
STORAGE_DRIVER=mysql

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=user_mysql_klien
DB_PASSWORD=password_mysql_klien
DB_NAME=videotron_ptsp
DB_POOL_LIMIT=10
```
> **Tips**: Jika `STORAGE_DRIVER=auto`, server otomatis memakai MySQL begitu kredensial aktif, dan fallback aman ke `data.json` bila diuji di laptop tanpa MySQL. Untuk server produksi/hosting klien, gunakan `STORAGE_DRIVER=mysql`.

## 3. Jalankan Aplikasi
```bash
npm run install:all
npm run build
npm start
```
Untuk verifikasi koneksi MySQL aktif, buka `http://<alamat-server>:3000/api/health` dan pastikan muncul:
```json
"storage": { "driver": "mysql", "database": "videotron_ptsp" }
```

## 4. Endpoint Riwayat Permanen
- Riwayat pelayanan & durasi: `GET /api/history/services?slug=ecourt&dateKey=2026-12-09`
- Riwayat gambar, video & swafoto: `GET /api/history/media?category=visitor_selfie`
