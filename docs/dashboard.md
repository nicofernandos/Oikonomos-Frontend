# Dashboard awal Oikonomos

Dashboard terbuka setelah login berhasil. Navigasi Ringkasan, Laporan, dan Inventaris menggunakan query URL tanpa menambah dependency router. Desain memakai Geist dan token biru yang sudah dipakai halaman login, dengan tabel posisi empat kas sebagai fokus.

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
- `DASHBOARD_SCREENSHOTS=1 npm run test:dashboard` untuk screenshot dan snapshot DOM berbasis mock di `.hallmark/dashboard/`.

Tes browser mengintersep seluruh request API dan memblokir origin eksternal lain. Tidak ada panggilan backend/database nyata dalam tes tersebut. Fixture bernama contoh pengujian dan nominal ekstrem hanya digunakan untuk menguji presisi, bukan data gereja.

Hallmark static lint dijalankan pada komponen dan CSS dashboard. Render tier Hallmark memerlukan puppeteer-core yang belum tersedia; pemeriksaan browser viewport dan screenshot dilakukan dengan Playwright yang sudah terpasang.

## Branch dan deployment

Implementasi berada di `feat/dashboard-awal`. Workflow Cloudflare Pages yang ada hanya dipicu push ke `main`; workflow deployment tidak diubah. Commit/push/merge tidak dilakukan otomatis.

Uji backend/database nyata memerlukan konfirmasi terpisah dari pemilik sebelum dilakukan.
