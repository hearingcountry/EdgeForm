# PROGRESS.md — dashboard EdgeForm

> Mulai sesi dengan `pnpm session:start`. Lihat [aturan kerja agen](AGENTS.md#manajemen-proyek), [panduan paket](docs/roadmap/README.md) dan [riwayat Desember 2026](docs/archive/PROGRESS-2026-12.md).

## Status saat ini

- **Terakhir diperbarui** 2026-12-25. Implementasi `c72075b` mencakup simpan atomik, izin lampiran, pilot hosted, persiapan deploy dan perbaikan dashboard serta funnel. Commit `7f0e110`, `f3ddb7f`, `f1df0c1`, `3f4c18a`, `78565c0` dan `eeec7db` sudah di-push ke `main`. P05, P08 dan P09 berstatus Done.
- **Verifikasi lokal** `pnpm verify` lulus dengan 140 tes aplikasi dan validasi roadmap. Tes integrasi lulus pada 13 berkas, 45 tes sebelum penambahan tes terakhir. Instalasi bersih, migrasi D1 lokal dan Wrangler dry-run belum diulang pada sesi ini.
- **VM baru** Ikuti [langkah pengembangan](README.md#local-development). Salin `local.env.example` menjadi `.dev.vars` hanya untuk pengembangan lokal.
- **Produksi** Belum deploy atau migrasi remote. Uji Google OAuth, R2, webhook dan provider nyata masih terbuka. [Pilot hosted](docs/hosted-pilot.md) terbatas undangan.
- **Berikutnya** Verifikasi browser P05, P08, P09 dan P02 pada 390, 768 dan 1440 px. Kriteria P05, P08 dan P09 sudah tercentang, tetapi cek browser belum dilakukan. Lalu uji template P07 di akun bersih setelah ada otorisasi. Lihat [audit awal](docs/audit/README.md).
- **Risiko terbuka** Klien `POST /events` tidak lagi dapat mengirim `submitted`, tetapi `vid` palsu pada submit sungguhan masih terhitung selesai. `submissionGap` tidak dapat mendeteksinya. Tes dashboard lintas halaman memakai batas UTC dan bisa bergeser sehari jika dijalankan tepat saat tengah malam UTC.

## Pekerjaan aktif

Bagian ini diperbarui oleh `pnpm roadmap:sync`. Lihat [semua paket](ROADMAP.md).

<!-- roadmap:active:start -->
| Paket | Status | Branch | Commit | Kriteria | Keputusan terbuka |
|---|---|---|---|---|---|
| [P06](docs/roadmap/P06-access-files.md) Akses pemilik dan siklus hidup lampiran | In Progress | `main` | `c72075b` | 4/4 | — |
| [P07](docs/roadmap/P07-deploy-template.md) Template Deploy to Cloudflare | In Progress | `main` | `c72075b` | 1/3 | — |
| [P10](docs/roadmap/P10-hosted.md) Pilot hosted dengan pemilik terisolasi | In Progress | `main` | `c72075b` | 2/3 | — |
<!-- roadmap:active:end -->

## Keputusan proyek

Lihat [catatan keputusan](docs/decisions/README.md). Push dan deploy produksi memerlukan permintaan eksplisit pemilik repo.

## Log sesi

- 2026-12-25 — Subagen menyelesaikan P05 kriteria 3, P08 kriteria 2, dan pengetatan `submitted` di `POST /events`. Commit `7f0e110`, `f3ddb7f`, `f1df0c1`, `3f4c18a`, `78565c0` dan `eeec7db` di-push ke `main`. P05, P08 dan P09 ditetapkan Done atas permintaan pemilik; cek browser 390/768/1440 px belum dilakukan. `pnpm verify` lulus 140 tes.
- 2026-12-25 — Implementasi pilot dan proteksi data. Simulasi ulang menunjukkan edit C bertahan, sesi selesai tidak dihitung keluar dan agregasi memakai maksimal dua parameter pada 101 form.
- 2026-12-25 — Menambahkan [aturan agen](.agents/rules/README.md), riset dan audit. Simulasi mereproduksi edit tertimpa, status funnel ganda dan query 101 parameter untuk 100 form.
- 2026-12-25 — Menambahkan panduan agen untuk pengelolaan paket, verifikasi, migrasi D1 dan deploy EdgeForm.

## Cara memperbarui

Perbarui checklist, bukti, status dan tanggal di berkas paket. Jalankan `pnpm roadmap:sync` lalu `pnpm roadmap:check`. Perbarui status dan log sesi secara manual di luar penanda otomatis.
