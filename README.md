# Oikonomos Frontend

Frontend React + TypeScript menggunakan Vite. Membutuhkan Node.js 22.12+ atau 24+ dan npm.

## Menjalankan

```sh
cd frontend
npm ci
npm run dev
```

Buka http://localhost:5173. Halaman awal adalah login. Setelah login, aplikasi
menampilkan ringkasan kas, laporan mingguan, transaksi, rekonsiliasi, dan daftar
inventaris dari backend, dengan pencarian lokal, loading, error, dan coba lagi.

## Backend

Salin `.env.example` menjadi `.env.local` bila perlu. Dengan `VITE_API_ORIGIN`
kosong, request `/api/...` saat development diteruskan proxy Vite ke
`http://localhost:3000`. Jalankan backend NestJS lokal dengan `npm run start:dev`. Menjalankan halaman dan
login akan memanggil backend tujuan; gunakan data operasional hanya dengan izin.

Untuk produksi, isi `VITE_API_ORIGIN` dengan origin backend tanpa `/api`, misalnya
`https://api-oikonomos.nicode.my.id`, lalu build ulang. Workflow deployment sudah
memasang nilai ini. Proxy Vite tidak tersedia di hasil build; origin kosong pada
produksi membutuhkan reverse proxy `/api`. Backend harus mengizinkan origin
frontend melalui CORS. Restart Vite setelah mengubah env. Jangan simpan rahasia
backend di variabel `VITE_*` karena nilainya dapat dibaca browser.

### Lapisan integrasi API

- `src/types/api.ts`: tipe respons berdasarkan kontrak backend. ID BIGINT dan
  nominal rupiah tetap string; format uang memakai BigInt tanpa kehilangan presisi.
- `src/lib/api.ts`: `apiRequest`, Bearer token, JSON/teks, AbortSignal, serta
  `ApiError` dengan `status` dan `retryAfter`. `apiGet` tetap tersedia untuk
  kompatibilitas. Path helper adalah bagian setelah `/api`, misalnya `/laporan`.
- `src/lib/services.ts`: fungsi bertipe yang dapat diimpor halaman:
  `authApi` (login/profil/password), `usersApi` (daftar/detail/buat/ubah/reset),
  `financeApi` (laporan/transaksi/persembahan/rekonsiliasi/kunci/saldo),
  `inventoryApi` (barang/kondisi/riwayat/pinjam/kembali/hapus/pulihkan), dan
  `systemApi` (health dan root teks). Pembuatan akun memakai `/users`, bukan alias
  lama `/auth/users`. Seluruh operasi unik pada kontrak sudah mempunyai fungsi.

Login memakai `authApi`; pembacaan dashboard memakai `apiGet` dengan client yang
sama. Token hanya disimpan
dalam state React, bukan localStorage; reload meminta login ulang. Checkbox ingat
username hanya menyimpan username. Respons 401 pada pembacaan dashboard menghapus
sesi dan menampilkan alasan login ulang; 403 tidak menghapus sesi.

UI tersedia untuk CRUD pengguna, input keuangan, dan inventaris/peminjaman.
Admin dapat menggunakan semua fitur yang tersedia, termasuk input keuangan dan
penguncian pada kedua mode persetujuan. Laporan terkunci tetap baca saja; pada mode
persetujuan aktif, penyetuju termasuk admin harus bukan penginput transaksi terakhir.
Backend tetap memvalidasi body, hak akses, dan seluruh syarat integritas.

Admin menyiapkan **saldo awal** melalui menu **Laporan → Saldo awal** menggunakan
`GET/POST /api/saldo/awal`. Empat nominal wajib string rupiah bulat nonnegatif
(maksimum BIGINT PostgreSQL), dengan tanggal tetap `2026-11-08`, catatan verifikasi
1–1000 karakter setelah trim, dan konfirmasi eksplisit. Input awal kosong: gunakan
saldo asli terverifikasi, bukan angka contoh. Setup hanya sekali; saldo awal apa
pun (termasuk sebagian) atau laporan yang sudah ada tidak dapat ditimpa. Status
dibaca ulang setelah simpan/konflik. Jangan otomatis mengulang POST saat koneksi
gagal. Peringatan persembahan merupakan hasil sukses, bukan error HTTP.

Kontrak lengkap: `docs/api-frontend.md`. `systemApi.health()` juga mengakses
database melalui backend; jangan panggil tanpa izin untuk lingkungan tujuan.

## Verifikasi

```sh
npm test
npm run test:login
npm run test:dashboard
npm run test:crud
npm run lint
npm run build
npm run preview
```

Build tersimpan di `dist/`. Preview hanya untuk memeriksa hasil build secara lokal.
Unit test dan browser test login/dashboard/CRUD/saldo awal menggunakan fetch mock/route interception,
bukan database atau API produksi. Jika browser bawaan Playwright belum terpasang,
gunakan `CHROME_PATH=/usr/bin/google-chrome npm test` ketika Chrome tersedia,
atau pasang Chromium dengan `npx playwright install chromium`.

---

## Referensi template

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
