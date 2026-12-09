# Sistem Informasi Videotron PTSP Pengadilan Negeri Sungguminasa

Aplikasi web full-stack real-time untuk sistem informasi Videotron **Pelayanan Terpadu Satu Pintu (PTSP) Pengadilan Negeri Sungguminasa Kelas IA** berbasis **React.js** (Frontend) dan **Node.js + Express + Socket.io** (Backend) yang dirancang untuk beroperasi di jaringan lokal (LAN) kantor pengadilan secara handal, ringan, dan responsif.

---

## 🏛️ Fitur Utama

### 1. Mode Display Layar Videotron (`/` atau `/display`)
- **Tampilan Penuh 100vw x 100vh** tanpa scrollbar (`overflow: hidden`), teroptimasi untuk resolusi 1080p (16:9).
- **Latar Belakang Resmi Dinamis**: Menggunakan template bingkai merah-oranye resmi pengadilan (`/uploads/background.png`).
- **Header Khusus**: Diberi padding horizontal 18% agar terlindung dari ornamen sudut template, dilengkapi logo resmi, teks instansi, dan **Jam Real-time WITA (Asia/Makassar, UTC+8)** beserta tanggal bahasa Indonesia.
- **5 Frame Vertikal Sejajar** (`grid-template-columns: repeat(5, 1fr)`):
  - **LOKET 1 - E-COURT** (`/operator/ecourt`)
  - **LOKET 2 - PIDANA** (`/operator/pidana`)
  - **LOKET 3 - PERDATA** (`/operator/perdata`)
  - **LOKET 4 - UMUM** (`/operator/umum`)
  - **LOKET 5 - HUKUM** (`/operator/hukum`)
- **Mode Istirahat Elegan**: Transisi kartu meredup halus dengan GPU acceleration, badge status kuning/oranye "ISTIRAHAT", teks "SEDANG ISTIRAHAT", serta estimasi jam kembali melayani.
- **Dukungan Mode Tampilan Fleksibel**: Dapat menampilkan kombinasi **Antrean + Petugas + Info Persyaratan** atau beralih ke **Mode Poster / Gambar Penuh**.
- **Footer Running Text (Maklumat Pelayanan)**: Label statis "MAKLUMAT PELAYANAN" di sisi kiri dan container flex-1 beranimasi marquee halus tanpa terpotong atau tumpang tindih.
- **Audio Chime Mandiri (Web Audio API)**: Suara lonceng pemanggilan antrean sintetis tanpa ketergantungan file MP3 eksternal, latensi nol di jaringan LAN.

### 2. Mode Dashboard Operator (`/operator/:slug`)
Rute khusus untuk PC masing-masing meja petugas:
- `/operator/ecourt`
- `/operator/pidana`
- `/operator/perdata`
- `/operator/umum`
- `/operator/hukum`
- **1-Klik Toggle Istirahat**: Input jam buka kembali dan tombol instan untuk mengaktifkan/menonaktifkan status istirahat.
- **Kontrol Antrean**: Panggil berikutnya (+1), panggil ulang (recall), set nomor antrean manual, dan reset nomor antrean loket terkait.
- **Manajemen Informasi & Petugas**: Ubah nama petugas jaga, jabatan, upload foto petugas, deskripsi persyaratan layanan, serta unggah poster loket.
- **Pratinjau Real-Time**: Melihat tampilan langsung kartu frame sebagaimana tampil di layar videotron.

### 3. Mode Super Admin (`/admin`)
- **Aksi Cepat Serentak**:
  - *Istirahat Serentak (Semua Loket)*
  - *Buka Semua Loket*
  - *Reset Semua Antrean Harian*
- **Pengaturan Teks Global**: Ubah judul utama header, nama badan induk, subjudul, dan teks Maklumat Pelayanan berjalan secara live.
- **Manajemen Media & Background**: Upload gambar latar belakang baru dan logo instansi.
- **Kontrol Penuh 5 Loket**: Editor menyeluruh untuk kelima frame PTSP dalam satu antarmuka.

---

## 📐 Arsitektur & Prinsip Desain

### SOLID Principles (Backend & Frontend)
- **Single Responsibility Principle (SRP)**:
  - Repositori (`JsonStorageRepository`) hanya bertugas untuk akses persistensi file `data.json`.
  - Service terpisah: `FrameService` (logika antrean & loket), `SettingsService` (identitas instansi), dan `UploadService` (validasi & penyimpanan berkas).
  - Controller HTTP dan Handler Socket.io hanya menangani protokol komunikasi dan delegasi ke service.
  - Komponen UI murni hanya merender tampilan; komunikasi data didelegasikan ke `apiClient`, `socketClient`, dan custom hook `useSocketState`.
- **Open/Closed Principle (OCP)**:
  - Komponen `LoketFrameCard` berbasis props/konfigurasi, sehingga mendukung mode antrean biasa atau mode poster penuh tanpa memodifikasi struktur inti kartu.
- **Dependency Inversion Principle (DIP)**:
  - Layanan bisnis bergantung pada abstraksi repositori penyimpanan, memudahkan migrasi di kemudian hari ke PostgreSQL, MySQL, atau MongoDB tanpa mengubah logika bisnis.

### Atomic Design (Frontend)
- **Atoms**: `BadgeStatus`, `Button`, `Input`, `ClockText`, `AvatarImage`, `Spinner`.
- **Molecules**: `QueueDisplay`, `OfficerCard`, `RestOverlay`, `MarqueeTicker`, `ImageUploader`.
- **Organisms**: `VideotronHeader`, `LoketFrameCard`, `OperatorControlPanel`, `AdminGlobalForm`.
- **Templates**: `VideotronLayout`, `DashboardLayout`.
- **Pages**: `DisplayPage`, `OperatorPage`, `AdminPage`.

---

## 🚀 Panduan Menjalankan Aplikasi

### Persyaratan Sistem
- Node.js (v18 ke atas disarankan, sudah diuji pada Node v24)
- Port `3000` (atau port LAN yang ditentukan)

### Langkah 1: Masuk ke Folder Proyek
```bash
cd videotron-ptsp
```

### Langkah 2: Menjalankan Server Produksi / Terintegrasi (Rekomendasi)
Aplikasi sudah dibuild dan siap disajikan langsung oleh server backend pada satu port:
```bash
npm start
```
Atau masuk ke folder backend:
```bash
cd backend
node src/app.js
```

Server akan aktif di:
- **Layar Videotron (Display)**: `http://localhost:3000/`
- **Dashboard Super Admin**: `http://localhost:3000/admin`
- **Meja Operator Loket 1 (E-Court)**: `http://localhost:3000/operator/ecourt`
- **Meja Operator Loket 2 (Pidana)**: `http://localhost:3000/operator/pidana`
- **Meja Operator Loket 3 (Perdata)**: `http://localhost:3000/operator/perdata`
- **Meja Operator Loket 4 (Umum)**: `http://localhost:3000/operator/umum`
- **Meja Operator Loket 5 (Hukum)**: `http://localhost:3000/operator/hukum`

### Langkah 3: Mengakses dari Komputer Lain di Jaringan LAN Kantor
Cari tahu Alamat IP Komputer Server (misal `192.168.1.100` via `ipconfig`), kemudian dari browser PC operator atau layar videotron buka:
- Display Layar: `http://192.168.1.100:3000/`
- Meja Operator E-Court: `http://192.168.1.100:3000/operator/ecourt`
- Meja Operator Pidana: `http://192.168.1.100:3000/operator/pidana`
- Meja Operator Perdata: `http://192.168.1.100:3000/operator/perdata`
- Meja Operator Umum: `http://192.168.1.100:3000/operator/umum`
- Meja Operator Hukum: `http://192.168.1.100:3000/operator/hukum`
- Super Admin: `http://192.168.1.100:3000/admin`

### Menjalankan Mode Pengembangan (Development)
Jika ingin mengubah kode sumber dengan live-reload:
```bash
# Terminal 1 - Jalankan backend (Port 3000)
cd backend
npm run dev

# Terminal 2 - Jalankan frontend Vite (Port 5173 dengan proxy otomatis ke 3000)
cd frontend
npm run dev
```

---

## ⚡ Performa & Optimasi
- **GPU Accelerated 60 FPS**: Animasi dan transisi nomor antrean, pergantian status istirahat, dan kartu menggunakan `transform` serta `opacity` dengan kurva `cubic-bezier(0.22, 1, 0.36, 1)`.
- **Bebas Lag di PC Kantor Spesifikasi Standar**: Tidak ada efek blur atau animasi shadow yang membebani CPU/GPU secara berulang.
- **Tahan Gangguan Jaringan (Fault-Tolerant)**: State tersinkronisasi via Socket.io dengan fallback otomatis ke HTTP REST API jika koneksi websocket terputus sesaat.
