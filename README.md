# Oikonomos Frontend

Frontend React + TypeScript menggunakan Vite. Membutuhkan Node.js 22.12+ atau 24+ dan npm.

## Menjalankan

```sh
cd frontend
npm ci
npm run dev
```

Buka http://localhost:5173. Edit `src/App.tsx` untuk mengembangkan halaman.
Halaman awal masih menggunakan demo React/Vite; belum ada fitur bisnis.

## Backend

Gunakan URL relatif `/api/...` untuk request API. Saat development, Vite
meneruskan request tersebut ke `http://localhost:3000` tanpa mengubah prefix `/api`.
Ubah target di `vite.config.ts` jika port backend berbeda.
Frontend tidak otomatis menjalankan backend atau mengakses database.
Untuk production, konfigurasi reverse proxy `/api` ke backend pada server deployment;
proxy Vite hanya berlaku saat development.

## Verifikasi

```sh
npm test
npm run lint
npm run build
npm run preview
```

Build tersimpan di `dist/`. Preview hanya untuk memeriksa hasil build secara lokal.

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
