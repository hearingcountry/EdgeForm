# PROGRESS.md — dashboard EdgeForm

> Mulai sesi dengan `pnpm session:start`. Lihat [aturan kerja agen](AGENTS.md#manajemen-proyek), [panduan paket](docs/roadmap/README.md) dan [riwayat Desember 2026](docs/archive/PROGRESS-2026-12.md).

## Status saat ini

- **Terakhir diperbarui** 2026-12-26. Implementasi `c72075b` mencakup simpan atomik, izin lampiran, pilot hosted, persiapan deploy dan perbaikan dashboard serta funnel. Commit `7f0e110`, `f3ddb7f`, `f1df0c1`, `3f4c18a`, `78565c0` dan `eeec7db` sudah di-push ke `main`. P05, P06, P08 dan P09 berstatus Done.
- **Verifikasi lokal** `pnpm verify` lulus dengan 176 tes aplikasi dan validasi roadmap. Tes integrasi lulus pada 17 berkas, 75 tes. P11 dan P12 berstatus Review, belum di-commit. Keduanya hanya ada di API, belum di UI. Instalasi bersih, migrasi D1 lokal dan Wrangler dry-run belum diulang pada sesi ini.
- **VM baru** Ikuti [langkah pengembangan](README.md#local-development). Salin `local.env.example` menjadi `.dev.vars` hanya untuk pengembangan lokal.
- **Produksi** Belum deploy atau migrasi remote. Uji Google OAuth, R2, webhook dan provider nyata masih terbuka. [Pilot hosted](docs/hosted-pilot.md) terbatas undangan.
- **Berikutnya** Pasang library browser di host (`sudo` diperlukan) agar audit P02 bisa jalan, lalu cek P02, P05, P08 dan P09 pada 390, 768 dan 1440 px. Kriteria P05, P08 dan P09 sudah tercentang, tetapi cek browser belum dilakukan. Untuk P10: putuskan apakah tabel laporan penyalahgunaan boleh ditambahkan (perlu migrasi). Lalu uji template P07 di akun bersih setelah ada otorisasi. Lihat [audit awal](docs/audit/README.md).
- **Risiko terbuka** P11: `created_at` baris yang dikirim ulang kini berisi waktu klaim, bukan waktu awal. Reconcile hanya berjalan saat pemilik membuka daftar pengiriman, tidak ada cron. Retry memakai kunci idempotensi, tetapi penerima yang tidak mendukungnya bisa tetap menerima dua kali. P12: impor dua penulisan, bukan satu transaksi. Klien `POST /events` tidak lagi dapat mengirim `submitted`, tetapi `vid` palsu pada submit sungguhan masih terhitung selesai. `submissionGap` tidak dapat mendeteksinya. Tes dashboard lintas halaman memakai batas UTC dan bisa bergeser sehari jika dijalankan tepat saat tengah malam UTC. Hapus akun belum menghapus `respondentEmail` dan `respondentName` pada form milik pemilik lain. Jika hapus R2 gagal setelah baris D1 terhapus, objek menjadi yatim dan hanya dicatat di log (`upload_object_cleanup_failed`).
## Pekerjaan aktif

Bagian ini diperbarui oleh `pnpm roadmap:sync`. Lihat [semua paket](ROADMAP.md).

<!-- roadmap:active:start -->
| Paket | Status | Branch | Commit | Kriteria | Keputusan terbuka |
|---|---|---|---|---|---|
| [P07](docs/roadmap/P07-deploy-template.md) Template Deploy to Cloudflare | In Progress | `main` | `c72075b` | 1/3 | — |
| [P10](docs/roadmap/P10-hosted.md) Pilot hosted dengan pemilik terisolasi | In Progress | `main` | `c72075b` | 2/3 | — |
| [P11](docs/roadmap/P11-deliveries.md) Pengiriman webhook dan email yang dapat dipulihkan | Review | — | — | 2/2 | — |
| [P12](docs/roadmap/P12-portable-forms.md) Eksperimen ekspor dan impor desain form | Review | — | — | 3/3 | — |
<!-- roadmap:active:end -->

## Keputusan proyek

Lihat [catatan keputusan](docs/decisions/README.md). Push dan deploy produksi memerlukan permintaan eksplisit pemilik repo.

## Log sesi

- 2026-12-26 — P11 dan P12 ditetapkan Review. P11: baris pending dikirim ulang lewat klaim atomik, retry gagal memakai kunci idempotensi, dan ada tes balapan. P12: ekspor versi 1 tanpa jawaban dan secret, tiga template impor sebagai draf, dan laporan kompatibilitas. `pnpm verify` lulus 176 tes; tes integrasi 75/75. Belum di-commit.
- 2026-12-26 — P06 ditetapkan Done (4/4, kode di `c72075b`). P10: batas respons (1000) dan file (25 MiB) per form dibuat keras dan atomik, dengan tes balapan. Pengecekan duplikat dipindah sebelum pengecekan kapasitas, sehingga retry dari responden yang sudah mengirim mendapat 409 `ALREADY_SUBMITTED`, bukan 403. `pnpm verify` lulus 147 tes; tes integrasi 52/52. Belum di-commit.
- 2026-12-25 — P10 kriteria 3 sebagian (belum dicentang): batas form keras dan atomik, endpoint hapus akun (`DELETE /api/auth/users/:id`, konfirmasi `DELETE`), dan dokumentasi pemulihan. Laporan penyalahgunaan butuh migrasi yang belum disetujui. P02 terhambat karena library browser belum terpasang. `pnpm verify` lulus 144 tes; tes integrasi 49/49. Belum di-commit.
- 2026-12-25 — Subagen menyelesaikan P05 kriteria 3, P08 kriteria 2, dan pengetatan `submitted` di `POST /events`. Commit `7f0e110`, `f3ddb7f`, `f1df0c1`, `3f4c18a`, `78565c0` dan `eeec7db` di-push ke `main`. P05, P08 dan P09 ditetapkan Done atas permintaan pemilik; cek browser 390/768/1440 px belum dilakukan. `pnpm verify` lulus 140 tes.
- 2026-12-25 — Implementasi pilot dan proteksi data. Simulasi ulang menunjukkan edit C bertahan, sesi selesai tidak dihitung keluar dan agregasi memakai maksimal dua parameter pada 101 form.

## Cara memperbarui

Perbarui checklist, bukti, status dan tanggal di berkas paket. Jalankan `pnpm roadmap:sync` lalu `pnpm roadmap:check`. Perbarui status dan log sesi secara manual di luar penanda otomatis.
