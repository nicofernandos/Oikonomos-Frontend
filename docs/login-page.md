# Halaman login Oikonomos

Halaman login memakai identitas biru yang sudah ada, font Geist lokal, serta panduan Hallmark. Tidak ada foto, logo final, statistik, atau testimoni buatan.

## Memasang logo sendiri

Simpan satu file logo di `src/assets/church-logo.png`. Format alternatif: `church-logo.svg`, `church-logo.webp`, `church-logo.jpg`, atau `church-logo.jpeg`.

Vite akan mendeteksi file saat pengembangan atau build. Placeholder bertuliskan Logo otomatis diganti gambar. Simpan hanya satu file dengan nama tersebut agar tidak ambigu.

Ukuran tampilan 56 × 56 px di desktop dan 44 × 44 px di ponsel. Gunakan logo persegi dengan latar transparan; PNG 224 × 224 px atau SVG dianjurkan. Gambar memakai `object-fit: contain`, sehingga tidak terpotong. Tidak perlu mengubah kode React.

## File utama

- `src/pages/LoginPage.tsx`: pengantar, logo, form, dan alur login yang sudah ada.
- `src/styles/tokens.css`: warna biru, font, skala tipografi dan jarak.
- `src/styles/login.css`: tata letak responsif dan state kontrol.
- `src/components/Footer.tsx`: pesan selamat datang dan tombol jeda.

Form tetap mengirim POST ke `${VITE_API_ORIGIN}/api/auth/login`, atau `/api/auth/login` jika origin tidak disetel. Fitur ingat username hanya menyimpan username, bukan password. Login sukses tetap menampilkan nama, peran, dan tombol Keluar sesuai perilaku sebelumnya; halaman dashboard baru tidak ditambahkan.

## Verifikasi tanpa database

Jalankan `npm run test:login`. Pengujian memakai Playwright yang sudah menjadi dependency project, menyalakan server frontend lokal di port 4174, dan memblokir semua akses API nyata. Respons login sukses dan gagal adalah fixture pengujian, bukan hasil autentikasi sungguhan.

Jika Google Chrome tersedia di `/usr/bin/google-chrome`, pengujian menggunakannya. Alternatifnya pasang browser dengan `npx playwright install chromium`, atau set `CHROME_PATH` ke executable browser sendiri. `TEST_BASE_URL` dapat menunjuk server frontend yang sudah berjalan.

Pengujian mencakup validasi wajib, tombol tampil/sembunyikan password, loading, sukses/gagal login, ingat username, logout, navigasi keyboard, reduced motion, serta overflow pada lebar 320 hingga 1920 px.

Pemeriksaan desain Hallmark menghasilkan perbandingan lokal di `.hallmark/compare.html`. File screenshot dan hasil perbandingan diabaikan Git.
