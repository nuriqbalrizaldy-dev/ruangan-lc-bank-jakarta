# Pengelolaan Ruangan Learning Center

Aplikasi web untuk manajemen reservasi dan peminjaman ruangan pelatihan di Gedung Learning Center (Lantai 1, Lantai 2, dan Lantai 3).

---

## Fitur Utama
1. **Jadwal & Dashboard**:
   - Ringkasan KPI: **Agenda Hari Ini**, **Agenda Besok**, dan **Ruangan Kosong / Available**.
   - Daftar jadwal kegiatan berurutan dari tanggal terbaru dengan sorotan warna khusus untuk agenda hari ini.
   - Pilihan tampilan jumlah baris (`5`, `10`, `15`, `20`) dan paginasi, serta ekspor data ke format CSV.
   - Bukti Reservasi Digital (*Digital Booking Pass*) lengkap dengan tombol salin.

2. **Formulir Peminjaman Ruangan**:
   - **Lantai 1**: *Ruang Meeting Kecil* (maks 4 orang) & *Ruang Meeting Besar* (maks 8 orang) — terpisah (tidak dapat digabungkan).
   - **Lantai 2**: *Hall 1* & *Hall 2* (dapat digabungkan), serta *Dining Room* (khusus terpisah, maks 15 orang).
   - **Lantai 3**: *Hall 1*, *Hall 2*, *Hall 3*, dan *Hall 4* (dapat digabungkan hanya untuk ruangan yang bersebelahan).
   - Pilihan layout ruangan dengan kapasitas otomatis per ruangan Hall: *Round Table* (maks 10 orang), *U-Shape* (maks 14 orang), *Classroom* (maks 20 orang), dan *Theater* (maks 25 orang).
   - Mendukung peminjaman multi-hari dan proteksi bentrok jadwal otomatis.

3. **Timeline Ketersediaan Mingguan**:
   - Matriks jadwal mingguan (Senin s.d. Minggu) dengan filter lantai dan reservasi cepat dari slot kosong.

---

## Panduan Upload ke GitHub & Deploy ke Vercel

### Environment Variables
Salin `.env.example` menjadi `.env` (untuk lokal) atau isi di pengaturan Environment Variables Vercel:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

### Langkah Deploy:
1. Upload seluruh isi folder proyek ini ke repositori GitHub Anda.
2. Hubungkan repositori ke [Vercel](https://vercel.com) (konfigurasi di `vercel.json` menggunakan Vite dan output `dist`).
3. Tambahkan environment variables Supabase di atas, lalu klik **Deploy**.
