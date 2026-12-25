# AGENTS.md — EdgeForm

EdgeForm adalah pembuat formulir dan survei mandiri. Aplikasi React memakai Vite, TanStack Router dan Base UI. Satu Cloudflare Worker melayani aset aplikasi dan API Hono. Drizzle mengakses D1 melalui binding `DB`.

## Mulai dan akhiri sesi

1. **Awal sesi** — Jalankan `pnpm session:start`. Jika belum bisa menjalankannya, baca [PROGRESS.md](PROGRESS.md), lalu gunakan `pnpm roadmap` dan `git log --oneline -15`. Buka berkas yang relevan dengan tugas. Hindari memindai seluruh repositori hanya untuk mencari progres terakhir.
2. **Selama sesi** — Buka paket terkait dengan `pnpm roadmap:show P02` atau ganti ID sesuai tugas. Catat perubahan status, checklist, bukti dan tanggal di berkas paket. Jalankan `pnpm roadmap:sync` setelah mengubah paket.
3. **Akhir sesi** — Perbarui bagian “Status saat ini” dan tambahkan satu entri terbaru di “Log sesi” dalam [PROGRESS.md](PROGRESS.md). Simpan maksimal lima entri dan arsipkan riwayat lama. Sebutkan commit yang relevan, status produksi dan hal yang belum diuji. Jalankan `pnpm roadmap:check`. Saat membuat commit, sertakan perubahan dokumentasi yang terkait.

## Manajemen proyek

| Informasi | Lokasi |
|---|---|
| Kondisi lokal dan produksi, risiko, langkah berikutnya, log sesi | [PROGRESS.md](PROGRESS.md) |
| Ringkasan seluruh paket dan progres per fase | [ROADMAP.md](ROADMAP.md) |
| Status, dependensi, checklist, keputusan terbuka dan bukti per paket | `docs/roadmap/Pxx-judul.md` sesuai [panduan paket](docs/roadmap/README.md) |
| Keputusan yang sudah disetujui | [Indeks keputusan](docs/decisions/README.md) dan `docs/decisions/DEC-NNN-judul.md` |
| Riwayat sesi sebelumnya | [Arsip progres](docs/archive/) |

Sumber status paket adalah berkas `docs/roadmap/P*.md`. Biarkan `pnpm roadmap:sync` menghasilkan seluruh `ROADMAP.md` dan bagian di antara penanda `roadmap:active` di `PROGRESS.md`. Edit bagian lain di dashboard secara manual.

- **Status kerja** — Gunakan `Backlog`, `In Progress`, `Blocked`, `Review`, `Done`, `Paused` atau `Cancelled`. Isi `blocked_reason` untuk paket `Blocked`.
- **Review** — Implementasi sudah tersedia di branch dan menunggu penggabungan ke `main`.
- **Done** — Semua kriteria selesai terpenuhi, perubahan sudah masuk ke `main`, commit tercatat dan bukti tersedia.
- **Deployment** — Catat terpisah dengan `—`, `Pending`, `Live`, `Failed` atau `Rolled back`. Sertakan `deploy_ref` untuk `Live`. Hasil lokal hanya membuktikan perilaku lokal.
- **Bukti** — Centang `- [x]` setelah memverifikasi hasil. Cantumkan tes, langkah uji browser, commit atau bukti deploy di tabel “Bukti verifikasi”. Biarkan `- [ ]` untuk hal yang belum diperiksa.
- **Keputusan** — Catat pertanyaan terbuka sebagai `D-xxx` dengan status `Terbuka`. Setelah disetujui, tautkan catatan keputusan dari paket dan indeks.
- **Laporan progres** — Sebut ID, status, jumlah kriteria selesai (x/y), hal yang belum diuji dan keputusan terbuka. Tautkan paket atau commit terkait.

## Perintah

| Tujuan | Perintah |
|---|---|
| Ringkasan sesi dan verifikasi opsional | `pnpm session:start` atau `pnpm session:start --verify` |
| Ringkasan, detail dan paket siap dikerjakan | `pnpm roadmap`, `pnpm roadmap:show P02`, `pnpm roadmap:next` |
| Sinkronisasi dan validasi dokumen | `pnpm roadmap:sync` lalu `pnpm roadmap:check` |
| Tes parser roadmap | `pnpm roadmap:test` |
| Server lokal | `pnpm dev` |
| Pemeriksaan tipe dan tes aplikasi | `pnpm typecheck`, `pnpm test` |
| Tes integrasi API | `pnpm exec vitest run --config vitest.integration.config.ts` |
| Tipe Worker, validasi roadmap, tes parser, build, tipe dan tes aplikasi | `pnpm verify` |
| Build Worker dan SPA | `pnpm run build` |
| Perbarui tipe binding Worker | `pnpm cf-typegen` |
| Terapkan migrasi yang tersedia ke D1 lokal | `pnpm db:migrate:local` |

## Konvensi kode

- Ikuti gaya berkas di sekitar perubahan. Kode aplikasi memakai TypeScript, indentasi dua spasi dan tanda kutip ganda. Alias `@/` mengarah ke `src/`.
- Letakkan rute di `src/client/routes/`, fitur di `src/client/features/` dan komponen bersama di `src/client/components/ui/`. TanStack Router menghasilkan `src/client/routeTree.gen.ts` secara otomatis.
- Sepakati kontrak data di `src/shared/schemas/` sebelum mengubah client dan server. Gunakan logika bersama agar validasi player dan API konsisten.
- Pisahkan API client per domain di `src/client/lib/api-<domain>.ts`. Pertahankan `src/client/lib/api.ts` sesuai [keputusan proyek](docs/decisions/README.md).
- Ikuti pola controller, service, repository dan module di `src/server/modules/`. Daftarkan modul di [app.module.ts](src/server/app.module.ts). Teruskan binding dari controller lewat konteks. Hindari impor langsung `cloudflare:workers` di modul agar tes Node tetap berjalan.
- Gunakan Vitest di `tests/**/*.test.ts` untuk aplikasi dan `node:test` untuk parser roadmap.

## Aturan wajib

Baca [indeks aturan](.agents/rules/README.md) dan panduan yang sesuai sebelum mengubah area terkait.

| Area | Panduan |
|---|---|
| API, query dan laporan | [D1 dan N+1](.agents/rules/n-plus-one.md) |
| Halaman dan alur pengguna | [Evaluasi heuristik](.agents/rules/heuristic-evaluation.md) dan [hukum UX](.agents/rules/ux-laws.md) |
| Builder, player, submit, file dan funnel | [Integritas form](.agents/rules/form-integrity.md) |
| Provider, prompt dan ringkasan | [AI untuk form](.agents/rules/ai-forms.md) |
| Login, kepemilikan, konfigurasi dan rilis | [Self-host dan hosted](.agents/rules/deployment.md) |

Lihat [audit produk dan teknis](docs/audit/README.md) untuk bukti awal. Verifikasi ulang temuan pada revisi yang sedang dikerjakan.

- **Hak akses** — Pertahankan allowlist `ADMIN_EMAILS`. Pilot hosted menggunakan `CREATOR_EMAILS` terpisah untuk pemilik form. Periksa izin di server. Uji akses admin dan responden saat mengubah autentikasi, formulir, respons atau lampiran.
- **Integritas respons** — Pertahankan `UNIQUE(form_id, dedupe_key)` dan penanganan konflik saat dua permintaan masuk bersamaan. Saat menduplikasi form, pastikan referensi logika dan sisipan jawaban menunjuk ke field salinan.
- **Kinerja D1** — Hindari satu query per field atau respons dalam loop. Ambil data secara berkelompok dan periksa jumlah query saat ukuran daftar bertambah.
- **UI dan UX** — Pertahankan Electric Violet dan token tema di [index.css](src/client/index.css). Periksa fokus keyboard, label, kontras, status menyimpan, pesan kesalahan dan pemulihan input. Hindari warna khusus mode terang pada inline style.
- **Audit visual** — Catat temuan sebagai F (fungsi), U (UX), V (visual), A (aksesibilitas) atau C (teks), dengan tingkat 0 (tanpa masalah) sampai 4 (menghalangi rilis). Sertakan rute, ukuran layar dan langkah reproduksi.
- **Rahasia dan data** — Jangan commit `.dev.vars`, token, kunci API, dump produksi atau jawaban pribadi. Samarkan data sensitif dalam log dan bukti verifikasi.

## Alur kerja perubahan

1. Tentukan paket dan bagian yang terdampak. Jika pengguna meminta kerja paralel, pisahkan worktree dan kepemilikan berkas. Agen utama menyatukan bukti dan memperbarui paket. Subagen tidak melakukan commit, push, deploy atau migrasi produksi tanpa instruksi eksplisit.
2. Tambahkan tes untuk perilaku yang berubah. Jalankan `pnpm verify` sebelum commit perubahan kode. Build sudah termasuk. Untuk perubahan dokumentasi saja, periksa tautan dan jalankan `pnpm roadmap:check`.
3. Untuk perubahan UI, uji rute terkait di browser lokal pada lebar 390, 768 dan 1440 px dalam mode terang dan gelap. Untuk perubahan alur form, uji dari builder hingga respons tersimpan, termasuk mode Classic dan Conversational yang terdampak.
4. Bedakan hasil tes Node dengan shim D1, runtime Workers lokal dan integrasi produksi. Catat penggunaan provider tiruan dan bagian yang belum diuji.

## Data, migrasi dan produksi

- Skema D1 berada di [schema.ts](src/server/database/schema.ts). Periksa apakah kolom JSON yang ada sudah mencukupi. Pembuatan migrasi baru memerlukan persetujuan pemilik. Setelah disetujui, jalankan `pnpm db:generate`, tinjau SQL di `drizzle/` dan uji secara lokal.
- Pertahankan kompatibilitas lampiran D1 lama saat binding R2 `UPLOADS` diaktifkan. Uji unggah, unduh dan hapus pada penyimpanan yang terdampak.
- Push dan deploy hanya atas permintaan eksplisit pemilik. Sebelum migrasi produksi, konfirmasi target `edgeform-db`, catat titik pemulihan dan tinjau migrasi yang akan diterapkan. Gunakan `pnpm db:migrate:remote` hanya untuk migrasi remote yang telah disetujui.
- **`pnpm run setup` mengubah produksi.** [Skrip setup](scripts/setup.ts) dapat membuat D1, mengubah `wrangler.jsonc`, menerapkan migrasi remote, melakukan deploy dan mengatur secret. Untuk deploy biasa yang telah disetujui, `pnpm run deploy` sudah mencakup build.

<!-- postman-cli:installation:start -->
Postman CLI is installed on this device, and can be used for API Engineering work.
<!-- postman-cli:installation:end -->
