# PROGRESS.md — catatan serah terima antar sesi

> **Untuk agen di sesi baru:** baca file ini dulu, lalu `git log --oneline -15`.
> Jangan memindai seluruh repo untuk mencari "progres terakhir". Semua yang perlu diketahui ada di sini.

## Status saat ini

- **Terakhir diperbarui:** 2026-12-22
- **Plan aktif:** MVP v1.0, Luminous Tactile UI (Electric Violet), Audit UX/Responsive & Inisiasi Repo GitHub Private (E1–E5, **selesai dan di-commit ke `main`**).
- **Simulasi browser lokal:** login admin, buat dan edit form, preview mobile, publish, kirim 2 respons, lalu verifikasi Responses dan Funnel dalam mode gelap. Form uji tersedia di `/f/simulasi-edgeform-umpan-balik`.
- **Implementasi lanjutan:** validasi submit Form Pintar, webhook `funnel.completed`, status provider AI per form, dan penyimpanan upload dengan binding R2 opsional.
- **Langkah berikutnya:** aktifkan bucket R2 produksi saat provisioning, lalu verifikasi Google OAuth, webhook, Resend, dan AI dengan konfigurasi produksi.
- **Branch sesi:** `main` (repo private GitHub `hearingcountry/EdgeForm`).
- **Produksi:** belum di-deploy ke Cloudflare Workers remote (`wrangler.jsonc` masih placeholder `database_id: 00000000-...` agar aman di repo publik/private sebelum provisioning via `pnpm run setup`).
- **Database lokal (Cloudflare D1 emulation via Wrangler):**
  - `edgeform-db` (binding `DB`, migrasi `0000_calm_taskmaster`, `0001_features_logic_automation`, dan `0002_automation_deliveries` sudah diterapkan secara lokal).
  - Akun admin lokal (`ADMIN_EMAILS` di `.dev.vars`, tidak di-commit ke Git) sudah dikonfigurasi untuk pengujian dashboard lokal.
- **Verifikasi terakhir:** `pnpm run typecheck` dan build Worker + SPA lulus. `pnpm run test` meluluskan **97 tes**, termasuk **16 tes integrasi** yang juga lulus saat dijalankan terpisah. Runtime Workers lokal berhasil mengunggah, mengunduh, dan menghapus objek R2 sebesar 1.625.000 byte.

## Plan aktif: MVP v1.0, Luminous Studio UI & Inisiasi GitHub (E1–E5)

| Paket | Isi | Status | Commit |
|---|---|---|---|
| E1 | Fondasi konfigurasi proyek, migrasi D1, arsitektur modular monolith Hono + Cloudflare Worker, Google OAuth 2.0 PKCE (Arctic), allowlist admin `ADMIN_EMAILS`, race-safe `UNIQUE(form_id, dedupe_key)`, serta unit test validasi & CSV sanitization | Selesai | `c746831`, `243dfe0`, `0791a1a` |
| E2 | Form Studio Builder (8 tipe field, drag-and-drop reorder, undo/redo 30 langkah, tema kustom, Desktop/Mobile preview, iframe embed), Dual-Mode Player (`Conversational` & `Classic` + draft `sessionStorage`), dan halaman Responses Analytics/Export | Selesai | `776ccbd` |
| E3 | Rombak Landing Page & Dashboard ke sistem **Luminous Tactile Studio** (nested tray + white island, primary terkunci **Electric Violet `#7c3aed`**, Capiler-inspired violet-obsidian horizon band untuk Live Studio, funnel & heatmap interaktif, sidebar collapsible ber-glossy pill) | Selesai | `776ccbd` |
| E4 | Audit Heuristic UX Laws, perbaikan responsive (`1440px`, `768px`, `390px`), pembersihan bug dark mode (hapus inline CSS var override, tambah `--ef-accent-ink` & 3-tier dark elevation), dan verifikasi `typecheck + test + build` | Selesai | `776ccbd` |
| E5 | Rapikan `README.md`, tulis `PROGRESS.md` serah terima, perkuat `.gitignore`, inisiasi Git dengan Conventional Commits, dan push ke repo private GitHub | Selesai | `docs` commit |

## Paket fitur 2026-12-22 (F1–F5, commit `537f355`)

Limpar positional dengan positioning "kelanjutan dari Google Forms dan Typeform".

| Paket | Isi | Status | File utama |
|---|---|---|---|
| F1 | **Form Pintar**: logika bersyarat (show/hide/require per pertanyaan), sisipan jawaban (`{fieldId}`), hidden field + parameter URL, engine bersama `logic-engine.ts` | Selesai | `src/shared/schemas/logic-engine.ts`, `src/server/modules/logic/`, `src/client/features/logic/`, `src/client/features/builder/components/logic-rule-editor.tsx` |
| F2 | **Funnel nyata**: event `opened/started/submitted/abandoned`, tabel `funnel_events`, analitik corong + drop-off per pertanyaan | Selesai | `src/server/modules/funnel/`, `src/shared/schemas/funnel.schema.ts`, `src/client/features/responses/components/funnel-analytics.tsx` |
| F3 | **Otomasi**: webhook outbound (HMAC-SHA256, retry, log delivery) + notifikasi email (Resend/mailto), event bus `automation-bus.ts` | Selesai | `src/server/modules/automation/`, `src/server/common/events/automation-bus.ts`, `src/client/features/automation/` |
| F4 | **Tipe pertanyaan baru**: `file_upload`, `nps`, `ranking`, `matrix` (12 tipe total) + analitik & export | Selesai | `src/server/modules/uploads/`, `src/client/features/player/components/field-renderer.tsx` |
| F5 | **AI**: buat draf form dari prompt, ringkas jawaban, provider Workers AI / OpenAI-compatible | Selesai | `src/server/modules/ai/`, `src/client/features/ai/` |

Endpoint baru yang ditambahkan:
`GET/POST /api/logic/*`, `POST /api/f/:slug/events`, `GET /api/forms/:id/funnel`,
`GET/PUT /api/automation/:formId/*`, `POST /api/uploads`, `GET /api/uploads/:id`,
`GET/PUT /api/ai/:formId/config`, `POST /api/ai/:formId/generate-form`,
`POST /api/ai/:formId/summarize`, `GET /api/ai/:formId/summary`.

## Belum dicek atau masih terbuka

- **Bucket R2 produksi belum diprovisikan:** jalur `UPLOADS` sudah diuji di runtime Workers lokal. Instalasi tanpa binding tetap memakai D1 untuk file sampai 1,49 MB. File D1 lama tetap bisa diunduh setelah bucket diaktifkan.
- **Provider AI belum dikonfigurasi:** butuh binding `AI` di `wrangler.jsonc` atau `OPENAI_API_KEY`. Tanpa itu, endpoint AI membalas `503` dengan pesan yang jelas.
- **Email butuh `RESEND_API_KEY`** di `.dev.vars`/Cloudflare Secrets; tanpa itu delivery email dicatat `failed`.
- **Deploy produksi Cloudflare Workers + D1:** belum dijalankan (`pnpm exec wrangler login && pnpm run setup`); `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_SECRET`, dan `ADMIN_EMAILS` perlu diisi ke Cloudflare Secrets saat provisioning.
- **Audit visual dark mode untuk rute internal:** Landing Page & gerbang `/dashboard` sudah diaudit di light/dark mode; **rute `/dashboard` dalam sesi login aktif, `/builder/:formId`, `/forms/:formId/responses`, dan `/f/:slug`** masih perlu satu putaran pengecekan visual dark mode di browser.
- **Pengujian end-to-end Google OAuth PKCE live:** alur login lokal sudah diverifikasi lewat dev bypass; callback Google OAuth sungguhan di domain Workers perlu dicek setelah deploy pertama.
- **Runtime tes integrasi otomatis:** `tests/integration/` memakai harness Node + shim D1 di atas `node:sqlite`. Upload R2 juga diuji terpisah di runtime Workers lokal dengan Wrangler.
- **Kartu funnel di landing (`analytics-bento.tsx`) masih pakai data dummy:** funnel asli kini tersedia di tab "Funnel" halaman Responses. Landing page belum disambungkan ke data nyata.

## Keputusan yang sudah diambil (jangan diulang)

- **Positioning (2026-12-22):** EdgeForm adalah pengembangan dari Google Forms dan Typeform, bukan tiruan 1:1. Jangan jadikan "Google" sebagai identitas merek; sebut Google hanya saat menjelaskan sign-in.
- **Warna primary terkunci ke Electric Violet (`#7c3aed` light / `#8b5cf6` fill & `#c4b5fd` ink di dark mode)** di seluruh aplikasi (logo, landing page, sidebar, dashboard, responses) — jangan pasang floating color switcher lagi dan jangan injeksi token warna light-only lewat inline `style={...}` karena menimpa `.dark`.
- **Satu Cloudflare Worker + satu D1 (`DB`)** dengan backend modular monolith bergaya NestJS (`src/server/modules/*`) dan Workers Static Assets (`run_worker_first: ["/api/*"]`).
- **Akses admin pakai allowlist `ADMIN_EMAILS`**; semua akun Google di luar allowlist otomatis mendapat role `respondent` (hanya bisa mengisi form terbit).
- **1 Google Account = 1 Submission** ditegakkan di level database lewat `UNIQUE(form_id, dedupe_key)` dengan pengecekan rekursif `isUniqueConstraintError` (`.cause`) agar kebal race condition.
- **Versi `@cloudflare/vite-plugin` dipin ke `^1.72.2`** dengan `compatibility_date: "2026-12-15"` di `wrangler.jsonc`.
- **Rahasia lokal (`.dev.vars`) tidak pernah di-commit** ke Git; `.gitignore` juga mengecualikan `.wrangler/`, `.tanstack/`, `dist/`, dan `src/client/routeTree.gen.ts`.
- **Standar UI & Motion:** hindari `transition-all`, `scale-0`, `ease-in`, ALL-CAPS eyebrow, dan middle-dot spam; selalu bungkus atau pisahkan `display` pada custom button CSS agar utilitas Tailwind (`hidden`, `lg:hidden`) tidak tertimpa.
- **Push dan deploy ke produksi** hanya dilakukan setelah pemilik repo meminta secara eksplisit.
- **Struktur bersama 5 paket fitur (2026-12-22):** kontrak dikunci lebih dulu di `src/shared/schemas/` (`form.schema.ts`, `logic-engine.ts`, `automation.schema.ts`, `ai.schema.ts`, `funnel.schema.ts`) sebelum implementasi paralel. Modul server baru harus mengikuti pola `controller/service/repository/module` dan mendaftarkan modulnya di `src/server/app.module.ts`. API client per domain terpisah di `src/client/lib/api-<domain>.ts` — jangan pernah edit `src/client/lib/api.ts`.
- **Event bus `src/server/common/events/automation-bus.ts`** untuk decoupling antar modul. Modul **dilarang** mengimpor `cloudflare:workers` — binding dikirim lewat `AutomationDispatchContext` dari controller. Modul yang butuh `cloudflare:workers` hanya bisa jalan di runtime Workers.
- **Migrasi DB tidak boleh dibuat tanpa persetujuan**: pakai kolom JSON yang sudah ada (`forms.webhook_json` / `email_json` / `ai_json`, `fields.logic_json` / `pipe_from`).
- **Tes integrasi API** dapat dijalankan tersendiri via `pnpm exec vitest run --config vitest.integration.config.ts` (Node + shim D1 `node:sqlite`).

## Log sesi (terbaru di atas, maksimal 10 baris)

- 2026-12-22 — Simulasi browser memverifikasi perbaikan urutan hook Dashboard, dua cabang logika bersyarat, sisipan nama, sumber URL dan nilai default, serta pengisian NPS, ranking, matrix, dan upload. Dua form uji lokal menyimpan tiga respons dan lampiran dapat diunduh kembali.
- 2026-12-22 — Selaraskan aturan Form Pintar di browser dan server, aktifkan webhook `funnel.completed`, verifikasi pembuatan draf dan cache ringkasan dengan provider AI tiruan, serta uji upload dan penghapusan objek pada R2 lokal.
- 2026-12-22 — Mulai ulang Vite lokal setelah pemuatan modul klien macet. Simulasi browser mengonfirmasi alur dashboard → builder → form publik → Responses. Daftarkan endpoint Funnel dan verifikasi setiap pertanyaan tercatat pada sesi percobaan.
- 2026-12-22 — Implementasi 5 paket fitur (F1 Form Pintar: logika bersyarat + sisipan jawaban + hidden field; F2 Funnel nyata + drop-off; F3 Otomasi: webhook HMAC + email + log delivery; F4 Tipe baru: file_upload/nps/ranking/matrix; F5 AI: generate form + ringkasan jawaban), 2 migrasi D1 baru, tes integrasi API (9/9, termasuk 409 duplikat) via harness Node + shim D1, dan `typecheck`/`test` (90/90)/`build` lulus.
- 2026-12-22 — Ubah positioning menjadi kelanjutan dari Google Forms dan Typeform (hero, meta, footer, FAQ, README), ganti label "Google 1:1" menjadi "Fair entries"/"Verified", hapus klaim teks funnel, dan riset celah fitur.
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

## Log sesi lama (dipindahkan dari PROGRESS.md)

- 2026-12-22 — Menguji Form Pintar, funnel, otomasi, AI simulasi dan R2 lokal.
- 2026-12-25 — Memindahkan status E1–E5 dan F1–F5 ke paket roadmap dan mengarsipkan catatan sebelumnya.
- 2026-12-25 — Menambahkan panduan agen untuk pengelolaan paket, verifikasi, migrasi D1 dan deploy EdgeForm.
- 2026-12-25 — Menambahkan [aturan agen](.agents/rules/README.md), riset dan audit. Simulasi mereproduksi edit tertimpa, status funnel ganda dan query 101 parameter untuk 100 form.
- 2026-12-25 — Implementasi pilot dan proteksi data. Simulasi ulang menunjukkan edit C bertahan, sesi selesai tidak dihitung keluar dan agregasi memakai maksimal dua parameter pada 101 form.
- 2026-12-25 — Subagen menyelesaikan P05 kriteria 3, P08 kriteria 2, dan pengetatan `submitted` di `POST /events`. Commit `7f0e110`, `f3ddb7f`, `f1df0c1`, `3f4c18a`, `78565c0` dan `eeec7db` di-push ke `main`. P05, P08 dan P09 ditetapkan Done atas permintaan pemilik; cek browser 390/768/1440 px belum dilakukan. `pnpm verify` lulus 140 tes.
- 2026-12-25 — P10 kriteria 3 sebagian (belum dicentang): batas form keras dan atomik, endpoint hapus akun (`DELETE /api/auth/users/:id`, konfirmasi `DELETE`), dan dokumentasi pemulihan. Laporan penyalahgunaan butuh migrasi yang belum disetujui. P02 terhambat karena library browser belum terpasang. `pnpm verify` lulus 144 tes; tes integrasi 49/49. Belum di-commit.
- 2026-12-26 — P06 ditetapkan Done (4/4, kode di `c72075b`). P10: batas respons (1000) dan file (25 MiB) per form dibuat keras dan atomik, dengan tes balapan. Pengecekan duplikat dipindah sebelum pengecekan kapasitas, sehingga retry dari responden yang sudah mengirim mendapat 409 `ALREADY_SUBMITTED`, bukan 403. `pnpm verify` lulus 147 tes; tes integrasi 52/52. Belum di-commit.
- 2026-12-26 — P11 dan P12 ditetapkan Review. P11: baris pending dikirim ulang lewat klaim atomik, retry gagal memakai kunci idempotensi, dan ada tes balapan. P12: ekspor versi 1 tanpa jawaban dan secret, tiga template impor sebagai draf, dan laporan kompatibilitas. `pnpm verify` lulus 176 tes; tes integrasi 75/75. Belum di-commit.

- 2026-12-26 — Audit browser selesai setelah library browser dipasang dengan sudo. Perbaikan: kontras teks tombol dark mode, kontras meta pertanyaan builder, header builder di 390 px, status simpan, badge, dan hint form publik. P02 Review. P11 dan P12 terverifikasi di browser (retry, ekspor, impor draf). P10: laporan penyalahgunaan (migrasi lokal dan API). `pnpm verify` lulus 181 tes; integrasi 80/80. Belum di-commit.
- 2026-12-26 — P10 lanjutan lewat subagen: UI laporan penyalahgunaan (tab Laporan di responses), UI hapus akun di menu akun, dan `GET /api/admin/pilot-usage`. Menu akun sebelumnya crash (`MenuGroupContext`), sudah diperbaiki. Tab responses di 390 px tidak lagi melebar. Browser lokal: 390 dan 1440 px, terang dan gelap (tanpa cek keyboard atau pembaca layar); dialog hapus dibatalkan, tidak ditekan. `pnpm verify` lulus 182 tes; integrasi 81/81. P10 tetap In Progress (2/3, D-001 terbuka). Belum di-commit.
