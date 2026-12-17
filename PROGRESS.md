# PROGRESS.md — catatan serah terima antar sesi

> **Untuk agen di sesi baru:** baca file ini dulu, lalu `git log --oneline -15`.
> Jangan memindai seluruh repo untuk mencari "progres terakhir". Semua yang perlu diketahui ada di sini.

## Status saat ini

- **Terakhir diperbarui:** 2026-12-18
- **Plan aktif:** MVP v1.0, Luminous Tactile UI (Electric Violet), Audit UX/Responsive & Inisiasi Repo GitHub Private (E1–E5, **selesai dan di-commit ke `main`**).
- **Langkah berikutnya:** uji alur end-to-end login admin + buat/edit/publish form di `/dashboard` & `/builder/:formId` (termasuk dark mode), lalu jalankan `pnpm exec wrangler login && pnpm run setup` saat siap deploy ke Cloudflare Workers produksi.
- **Branch sesi:** `main` (repo private GitHub `hearingcountry/EdgeForm`).
- **Produksi:** belum di-deploy ke Cloudflare Workers remote (`wrangler.jsonc` masih placeholder `database_id: 00000000-...` agar aman di repo publik/private sebelum provisioning via `pnpm run setup`).
- **Database lokal (Cloudflare D1 emulation via Wrangler):**
  - `edgeform-db` (binding `DB`, migrasi `drizzle/0000_calm_taskmaster.sql` sudah diterapkan secara lokal).
  - Akun admin lokal (`ADMIN_EMAILS` di `.dev.vars`, tidak di-commit ke Git) sudah dikonfigurasi untuk pengujian dashboard lokal.
- **Verifikasi terakhir:** `pnpm run typecheck` (0 error), `pnpm run test` (8/8 lulus di `tests/validation-and-utils.test.ts`), `pnpm run build` (Worker `106.70 kB` gzip + Client SPA `1.52s`), serta audit browser langsung di `1440×900`, `768×1024`, dan `390×844` (`0px` horizontal overflow).

## Plan aktif: MVP v1.0, Luminous Studio UI & Inisiasi GitHub (E1–E5)

| Paket | Isi | Status | Commit |
|---|---|---|---|
| E1 | Fondasi konfigurasi proyek, migrasi D1, arsitektur modular monolith Hono + Cloudflare Worker, Google OAuth 2.0 PKCE (Arctic), allowlist admin `ADMIN_EMAILS`, race-safe `UNIQUE(form_id, dedupe_key)`, serta unit test validasi & CSV sanitization | Selesai | `c746831`, `243dfe0`, `0791a1a` |
| E2 | Form Studio Builder (8 tipe field, drag-and-drop reorder, undo/redo 30 langkah, tema kustom, Desktop/Mobile preview, iframe embed), Dual-Mode Player (`Conversational` & `Classic` + draft `sessionStorage`), dan halaman Responses Analytics/Export | Selesai | `776ccbd` |
| E3 | Rombak Landing Page & Dashboard ke sistem **Luminous Tactile Studio** (nested tray + white island, primary terkunci **Electric Violet `#7c3aed`**, Capiler-inspired violet-obsidian horizon band untuk Live Studio, funnel & heatmap interaktif, sidebar collapsible ber-glossy pill) | Selesai | `776ccbd` |
| E4 | Audit Heuristic UX Laws, perbaikan responsive (`1440px`, `768px`, `390px`), pembersihan bug dark mode (hapus inline CSS var override, tambah `--ef-accent-ink` & 3-tier dark elevation), dan verifikasi `typecheck + test + build` | Selesai | `776ccbd` |
| E5 | Rapikan `README.md`, tulis `PROGRESS.md` serah terima, perkuat `.gitignore`, inisiasi Git dengan Conventional Commits, dan push ke repo private GitHub | Selesai | `docs` commit |

## Belum dicek atau masih terbuka

- **Deploy produksi Cloudflare Workers + D1:** belum dijalankan (`pnpm exec wrangler login && pnpm run setup`); `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_SECRET`, dan `ADMIN_EMAILS` perlu diisi ke Cloudflare Secrets saat provisioning.
- **Audit visual dark mode untuk rute internal:** Landing Page & gerbang `/dashboard` sudah diaudit di light/dark mode; **rute `/dashboard` dalam sesi login aktif, `/builder/:formId`, `/forms/:formId/responses`, dan `/f/:slug`** masih perlu satu putaran pengecekan visual dark mode di browser.
- **Pengujian end-to-end Google OAuth PKCE live:** alur login lokal sudah diverifikasi lewat dev bypass; callback Google OAuth sungguhan di domain Workers perlu dicek setelah deploy pertama.
- **Cakupan tes integrasi API:** saat ini unit test mencakup validasi schema, kontras warna, dan sanitasi CSV (`8/8`); tes integrasi HTTP untuk endpoint `/api/forms` dan `/api/public/forms/:slug/submissions` (termasuk status `409` duplikat) bisa ditambahkan pada iterasi berikutnya.

## Keputusan yang sudah diambil (jangan diulang)

- **Warna primary terkunci ke Electric Violet (`#7c3aed` light / `#8b5cf6` fill & `#c4b5fd` ink di dark mode)** di seluruh aplikasi (logo, landing page, sidebar, dashboard, responses) — jangan pasang floating color switcher lagi dan jangan injeksi token warna light-only lewat inline `style={...}` karena menimpa `.dark`.
- **Satu Cloudflare Worker + satu D1 (`DB`)** dengan backend modular monolith bergaya NestJS (`src/server/modules/*`) dan Workers Static Assets (`run_worker_first: ["/api/*"]`).
- **Akses admin pakai allowlist `ADMIN_EMAILS`**; semua akun Google di luar allowlist otomatis mendapat role `respondent` (hanya bisa mengisi form terbit).
- **1 Google Account = 1 Submission** ditegakkan di level database lewat `UNIQUE(form_id, dedupe_key)` dengan pengecekan rekursif `isUniqueConstraintError` (`.cause`) agar kebal race condition.
- **Versi `@cloudflare/vite-plugin` dipin ke `^1.72.2`** dengan `compatibility_date: "2026-12-15"` di `wrangler.jsonc`.
- **Rahasia lokal (`.dev.vars`) tidak pernah di-commit** ke Git; `.gitignore` juga mengecualikan `.wrangler/`, `.tanstack/`, `dist/`, dan `src/client/routeTree.gen.ts`.
- **Standar UI & Motion:** hindari `transition-all`, `scale-0`, `ease-in`, ALL-CAPS eyebrow, dan middle-dot spam; selalu bungkus atau pisahkan `display` pada custom button CSS agar utilitas Tailwind (`hidden`, `lg:hidden`) tidak tertimpa.
- **Push dan deploy ke produksi** hanya dilakukan setelah pemilik repo meminta secara eksplisit.

## Log sesi (terbaru di atas, maksimal 10 baris)

- 2026-12-18 — Inisiasi Git + repo private GitHub (`hearingcountry/EdgeForm`), perbarui `README.md`, `.gitignore`, dan buat `PROGRESS.md` serah terima dengan Conventional Commits; seluruh pengecekan `typecheck`, `test` (8/8), dan `build` lulus.
- 2026-12-18 — Perbaikan menyeluruh Dark Mode (hapus inline `getAccentStyleVars` yang menimpa `.dark`, tambah 3-tier dark elevation `--ef-frame`/`--ef-tray`/`--ef-island` & `--ef-accent-ink`, adaptasi avatar, heatmap, ring track, dan event pass) serta audit Heuristic UX + Responsive (`1440px`, `768px`, `390px`: 0 overflow, fix hamburger desktop & kontras navbar/switcher mobile).
- 2026-12-18 — Kunci primary ke **Electric Violet (`#7c3aed`)** di seluruh aplikasi, rombak Live Studio menjadi Capiler-inspired **Atmospheric Violet-Obsidian Horizon Band** (`public/assets/studio-violet-horizon.jpg`), seragamkan gap vertikal antar-section (`py-20 lg:py-24`), dan terapkan gaya **Luminous Tactile Studio** ke Dashboard, AppShell Sidebar, Workspace Pulse, dan Responses.
- 2026-12-17 — Implementasi penuh EdgeForm MVP v1.0 (modular monolith Hono + D1 Drizzle, Arctic Google OAuth PKCE, allowlist admin, Form Studio Builder 8 tipe field + drag-and-drop + undo/redo + preview + iframe embed, Dual-Mode Player, Responses Analytics + safe CSV/JSON export, dan unit tests).

## Cara memperbarui file ini

1. **Plan baru:** ganti bagian "Plan aktif" dengan tabel paket baru (status "Belum mulai"). Pindahkan plan lama menjadi satu baris di "Riwayat plan".
2. **Paket selesai:** ubah statusnya menjadi "Selesai" dan isi commit-nya. Jangan hapus barisnya.
3. **Semua paket selesai:** biarkan tabelnya apa adanya sampai ada plan baru.
4. **Akhir sesi:** perbarui "Status saat ini" dan tambahkan satu baris di "Log sesi". Hapus baris log terlama bila lebih dari 10.

## Riwayat plan

- 2026-12-17 s.d. 18 — Fondasi MVP v1.0 EdgeForm (modular monolith Cloudflare Worker + D1, Form Studio, Dual-Mode Player, Analytics/Export) & iterasi desain Luminous Tactile Studio + Audit UX/Responsive selesai.
