# PROGRESS.md — dashboard EdgeForm

> Mulai sesi dengan `pnpm session:start`. Lihat [aturan kerja agen](AGENTS.md#manajemen-proyek), [panduan paket](docs/roadmap/README.md) dan [riwayat Desember 2026](docs/archive/PROGRESS-2026-12.md).

## Status saat ini

- **Terakhir diperbarui** 2026-12-25. Implementasi `c72075b` mencakup simpan atomik, izin lampiran, pilot hosted, persiapan deploy dan perbaikan dashboard serta funnel. Commit lokal `7f0e110` (P08) dan `f3ddb7f` (P09) belum di-push. Perubahan P05 (kriteria 3), kelanjutan P08 (kriteria 2) dan pengetatan `submitted` di funnel masih uncommitted.
- **Verifikasi lokal** `pnpm verify` lulus dengan 140 tes aplikasi dan validasi roadmap. Tes integrasi lulus pada 13 berkas, 45 tes sebelum penambahan tes terakhir. Instalasi bersih, migrasi D1 lokal dan Wrangler dry-run belum diulang pada sesi ini.
- **VM baru** Ikuti [langkah pengembangan](README.md#local-development). Salin `local.env.example` menjadi `.dev.vars` hanya untuk pengembangan lokal.
- **Produksi** Belum deploy atau migrasi remote. Uji Google OAuth, R2, webhook dan provider nyata masih terbuka. [Pilot hosted](docs/hosted-pilot.md) terbatas undangan.
- **Berikutnya** Commit perubahan uncommitted dan push setelah pemilik setuju. Verifikasi browser P05, P08, P09 dan P02 pada 390, 768 dan 1440 px. Lalu uji template P07 di akun bersih setelah ada otorisasi. Lihat [audit awal](docs/audit/README.md).
- **Risiko terbuka** Klien `POST /events` tidak lagi dapat mengirim `submitted`, tetapi `vid` palsu pada submit sungguhan masih terhitung selesai. `submissionGap` tidak dapat mendeteksinya. Tes dashboard lintas halaman memakai batas UTC dan bisa bergeser sehari jika dijalankan tepat saat tengah malam UTC.

## Pekerjaan aktif

Bagian ini diperbarui oleh `pnpm roadmap:sync`. Lihat [semua paket](ROADMAP.md).

<!-- roadmap:active:start -->
| Paket | Status | Branch | Commit | Kriteria | Keputusan terbuka |
|---|---|---|---|---|---|
| [P05](docs/roadmap/P05-save-publish.md) Simpan dan terbitkan versi yang konsisten | Review | `main` | `c72075b` | 3/3 | — |
| [P06](docs/roadmap/P06-access-files.md) Akses pemilik dan siklus hidup lampiran | In Progress | `main` | `c72075b` | 4/4 | — |
| [P07](docs/roadmap/P07-deploy-template.md) Template Deploy to Cloudflare | In Progress | `main` | `c72075b` | 1/3 | — |
| [P08](docs/roadmap/P08-scale.md) Dashboard, analitik dan ekspor sesuai batas D1 | Review | `main` | `7f0e110` | 3/3 | — |
| [P09](docs/roadmap/P09-funnel.md) Akurasi funnel dan cakupan ringkasan AI | Review | `main` | `f3ddb7f` | 3/3 | — |
| [P10](docs/roadmap/P10-hosted.md) Pilot hosted dengan pemilik terisolasi | In Progress | `main` | `c72075b` | 2/3 | — |
<!-- roadmap:active:end -->

## Keputusan proyek

Lihat [catatan keputusan](docs/decisions/README.md). Push dan deploy produksi memerlukan permintaan eksplisit pemilik repo.

## Log sesi

- 2026-12-25 — Commit `7f0e110` (P08) dan `f3ddb7f` (P09). Subagen menyelesaikan P05 kriteria 3 (pemulihan draf API lintas versi dan akun), P08 kriteria 2 (hitungan lintas halaman dan rentang analitik), dan pengetatan `submitted` di `POST /events`. Status P05, P08 dan P09 menjadi Review. `pnpm verify` lulus 140 tes; tes integrasi lulus. Belum di-push.
- 2026-12-25 — Subagen mengerjakan P08 dan P09 di tree bersama. P09: `vid` dikirim saat submit, rekonsiliasi submissions dan completed, ringkasan AI menyimpan cakupan dan status usang tanpa migrasi. P08: ekspor memakai keyset 500 baris per halaman, label total dashboard, dan uji dua pemilik 99/100/101 form (maksimal 2 bound parameter). Ekspor 10.000 respons: 24 statement, 137 ms. Belum di-commit.
- 2026-12-25 — Implementasi pilot dan proteksi data. Simulasi ulang menunjukkan edit C bertahan, sesi selesai tidak dihitung keluar dan agregasi memakai maksimal dua parameter pada 101 form.
- 2026-12-25 — Menambahkan [aturan agen](.agents/rules/README.md), riset dan audit. Simulasi mereproduksi edit tertimpa, status funnel ganda dan query 101 parameter untuk 100 form.
- 2026-12-25 — Menambahkan panduan agen untuk pengelolaan paket, verifikasi, migrasi D1 dan deploy EdgeForm.

## Cara memperbarui

Perbarui checklist, bukti, status dan tanggal di berkas paket. Jalankan `pnpm roadmap:sync` lalu `pnpm roadmap:check`. Perbarui status dan log sesi secara manual di luar penanda otomatis.
