# PROGRESS.md — dashboard EdgeForm

> Mulai sesi dengan `pnpm session:start`. Lihat [aturan kerja agen](AGENTS.md#manajemen-proyek), [panduan paket](docs/roadmap/README.md) dan [riwayat Desember 2026](docs/archive/PROGRESS-2026-12.md).

## Status saat ini

- **Terakhir diperbarui** 2026-12-25. Implementasi `c72075b` mencakup simpan atomik, izin lampiran, pilot hosted, persiapan deploy dan perbaikan dashboard serta funnel.
- **Verifikasi lokal** `pnpm verify` lulus dengan 107 tes aplikasi dan 12 tes roadmap. Instalasi dari salinan Git bersih, migrasi D1 lokal dan Wrangler dry-run berhasil.
- **VM baru** Ikuti [langkah pengembangan](README.md#local-development). Salin `local.env.example` menjadi `.dev.vars` hanya untuk pengembangan lokal.
- **Produksi** Belum deploy atau migrasi remote. Uji Google OAuth, R2, webhook dan provider nyata masih terbuka. [Pilot hosted](docs/hosted-pilot.md) terbatas undangan.
- **Berikutnya** Verifikasi browser P02/P05, uji template P07 di akun bersih setelah ada otorisasi, lalu periksa kesiapan rilis P03. Lihat [audit awal](docs/audit/README.md).

## Pekerjaan aktif

Bagian ini diperbarui oleh `pnpm roadmap:sync`. Lihat [semua paket](ROADMAP.md).

<!-- roadmap:active:start -->
| Paket | Status | Branch | Commit | Kriteria | Keputusan terbuka |
|---|---|---|---|---|---|
| [P05](docs/roadmap/P05-save-publish.md) Simpan dan terbitkan versi yang konsisten | In Progress | `main` | `c72075b` | 2/3 | — |
| [P06](docs/roadmap/P06-access-files.md) Akses pemilik dan siklus hidup lampiran | In Progress | `main` | `c72075b` | 4/4 | — |
| [P07](docs/roadmap/P07-deploy-template.md) Template Deploy to Cloudflare | In Progress | `main` | `c72075b` | 1/3 | — |
| [P08](docs/roadmap/P08-scale.md) Dashboard, analitik dan ekspor sesuai batas D1 | In Progress | `main` | `c72075b` | 0/3 | — |
| [P09](docs/roadmap/P09-funnel.md) Akurasi funnel dan cakupan ringkasan AI | In Progress | `main` | `c72075b` | 0/3 | — |
| [P10](docs/roadmap/P10-hosted.md) Pilot hosted dengan pemilik terisolasi | In Progress | `main` | `c72075b` | 2/3 | — |
<!-- roadmap:active:end -->

## Keputusan proyek

Lihat [catatan keputusan](docs/decisions/README.md). Push dan deploy produksi memerlukan permintaan eksplisit pemilik repo.

## Log sesi

- 2026-12-25 — Implementasi pilot dan proteksi data. Simulasi ulang menunjukkan edit C bertahan, sesi selesai tidak dihitung keluar dan agregasi memakai maksimal dua parameter pada 101 form.
- 2026-12-25 — Menambahkan [aturan agen](.agents/rules/README.md), riset dan audit. Simulasi mereproduksi edit tertimpa, status funnel ganda dan query 101 parameter untuk 100 form.
- 2026-12-25 — Menambahkan panduan agen untuk pengelolaan paket, verifikasi, migrasi D1 dan deploy EdgeForm.
- 2026-12-25 — Memindahkan status E1–E5 dan F1–F5 ke paket roadmap dan mengarsipkan catatan sebelumnya.
- 2026-12-22 — Menguji Form Pintar, funnel, otomasi, AI simulasi dan R2 lokal.

## Cara memperbarui

Perbarui checklist, bukti, status dan tanggal di berkas paket. Jalankan `pnpm roadmap:sync` lalu `pnpm roadmap:check`. Perbarui status dan log sesi secara manual di luar penanda otomatis.
