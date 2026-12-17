# Dashboard awal Oikonomos

Dashboard terbuka setelah login berhasil. Navigasi Ringkasan, Laporan, dan Inventaris menggunakan query URL tanpa menambah dependency router. Desain memakai Geist dan token biru yang sudah dipakai halaman login, dengan tabel posisi empat kas sebagai fokus.

## Layout aplikasi responsif

Dashboard memakai seluruh lebar viewport dan minimal setinggi layar, termasuk desktop ultrawide. Batas lebar dan perataan tengah dari root template dinonaktifkan hanya ketika dashboard aktif; halaman login tetap memakai layout sebelumnya.

- `src/components/layout/DashboardLayout.tsx`: shell bersama untuk Ringkasan, Laporan, dan Inventaris; skip link, main landmark, serta navigasi mobile.
- `Sidebar.tsx`: identitas Oikonomos dan navigasi aktif di sisi kiri desktop. Sidebar tetap terlihat ketika halaman digulir.
- `Navbar.tsx`: lokasi halaman, identitas/peran pengguna, tombol keluar, serta pembuka menu mobile.
- `PageHeader.tsx`: judul, penjelasan halaman, dan tombol perbarui data.
- `DashboardFooter.tsx`: footer statis di bawah konten, berada di dasar viewport pada halaman pendek tanpa menutupi konten.
- `src/styles/app-layout.css`: layout full-width, breakpoint, dan token permukaan aplikasi. `dashboard.css` mengatur kartu ringkasan, tabel, serta state data.

Pada lebar sampai 70rem, sidebar desktop diganti dialog navigasi modal. Fokus keyboard tetap di menu, Escape/tombol tutup mengembalikan fokus ke pembukanya, pemilihan tujuan menutup menu, dan perpindahan ke desktop menutup dialog. Pada ponsel, ringkasan serta nilai tabel ditumpuk agar nominal tetap terbaca tanpa scroll horizontal halaman. Konten panjang tetap menggunakan scroll vertikal normal, bukan dipaksa muat dalam satu layar.

Arahan visual memakai skill Popular Web Designs (hierarki Geist, permukaan ringan, warna fungsional) dan Ponytail untuk perubahan minimal tanpa dependency tambahan. Warna biru, logo, kontrak API, serta data keuangan yang sudah ada dipertahankan. Tidak ada angka dashboard atau grafik buatan.

## Kontrak backend

- `POST /api/auth/login`: respons `{ access_token, user }` membuka dashboard.
- `GET /api/laporan`: daftar laporan terbaru lebih dahulu; laporan pertama menjadi pilihan awal.
- `GET /api/laporan/:id`: saldo empat kas, transaksi, total, status laporan, dan hasil rekonsiliasi untuk periode terpilih.
- `GET /api/inventaris`: daftar barang, lokasi, kondisi, dan penanggung jawab.

Semua GET mengirim `Authorization: Bearer <access_token>`. Origin mengikuti `VITE_API_ORIGIN`, sama dengan login; tanpa variabel tersebut request memakai origin frontend dan proxy Vite yang sudah ada.

Nominal dan ID BIGINT tetap string. Perhitungan penerimaan/pengeluaran menggunakan BigInt dan pemformatan rupiah tidak melalui Number. Persembahan bulanan sudah termasuk penerimaan kas gereja, sehingga tidak dijumlahkan lagi. Saldo adalah saldo pada laporan yang dipilih, bukan klaim saldo real-time hari ini. Rekonsiliasi yang snapshot saldo sistemnya berbeda dari saldo akhir ditandai perlu diperiksa ulang.

Token hanya disimpan dalam state React, bukan localStorage. Reload memerlukan login ulang; username tersimpan hanya bila pengguna mencentang Ingat username. Respons 401 menghapus sesi dari UI dan menjelaskan perlunya login kembali. Keluar menghapus sesi frontend; tidak ada endpoint logout/revokasi token baru.

## Cakupan

Dashboard ini hanya membaca data. Semua peran backend dapat membaca; tombol untuk membuat, mengubah, menghapus, merekonsiliasi, dan mengunci laporan belum disediakan. Hak penulisan tetap milik backend: inventaris oleh admin, keuangan oleh bendahara, penguncian mengikuti konfigurasi persetujuan majelis.

Halaman memiliki loading, empty, error/retry, dan full state. Kegagalan keuangan tidak menutup inventaris, dan sebaliknya. Navigasi, periode, serta pencarian disimpan dalam query `view`, `laporan`, `transaksi`, dan `q`. Data tetap dibaca ulang dari API saat login atau tombol Perbarui data dipakai.

## Verifikasi lokal tanpa database

- `npm run build`
- `npm run lint`
- `CHROME_PATH=/usr/bin/google-chrome npm test` jika Chromium bawaan Playwright belum terpasang; jika sudah, `npm test` cukup.
- `npm run test:login`
- `npm run test:dashboard`
- `DASHBOARD_SCREENSHOTS=1 npm run test:dashboard` untuk screenshot dan snapshot DOM berbasis mock di `.hallmark/dashboard/`. Screenshot merender ulang DOM terverifikasi dalam dokumen baru karena Chrome terpasang dapat menangkap frame SPA lama; screenshot bukan bukti data produksi. Interaksi dan geometri tetap diuji pada aplikasi React yang hidup.

Tes browser mengintersep seluruh request API dan memblokir origin eksternal lain. Tidak ada panggilan backend/database nyata dalam tes tersebut. Fixture bernama contoh pengujian dan nominal ekstrem hanya digunakan untuk menguji presisi, bukan data gereja.

Tes dashboard mencakup pemisahan landmark layout, indikator navigasi aktif, keyboard/Escape pada menu mobile, penutupan saat resize ke desktop, footer halaman pendek, serta lebar penuh sampai 2560px. Pemeriksaan overflow Ringkasan, Laporan, dan Inventaris mencakup 320, 375, 768, 1024, 1280, 1440, dan 1920px. Snapshot visual tersedia pada 375, 1280, 1440, dan 1920px. Pengujian memakai Playwright yang sudah terpasang.

## Branch dan deployment

Implementasi berada di `feat/dashboard-awal`. Workflow Cloudflare Pages yang ada hanya dipicu push ke `main`; workflow deployment tidak diubah. Commit dilakukan sesuai permintaan; push/merge memerlukan permintaan terpisah.

Uji backend/database nyata memerlukan konfirmasi terpisah dari pemilik sebelum dilakukan.
