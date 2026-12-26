# PROGRESS.md — dashboard EdgeForm

> Mulai sesi dengan `pnpm session:start`. Lihat [aturan kerja agen](AGENTS.md#manajemen-proyek), [panduan paket](docs/roadmap/README.md) dan [riwayat Desember 2026](docs/archive/PROGRESS-2026-12.md).

## Status saat ini

- **Riset dashboard** [Usulan prioritas](docs/audit/dashboard-research.md) berdasarkan kode di `f269467`. Grafik respons harian, pencarian lintas halaman dan status inbox tersedia secara lokal. Pencarian lintas form, filter tanggal dan status inbox telah diuji lokal. P13 dan P14 menunggu pencatatan commit.
- **Terakhir diperbarui** 2026-12-26. Implementasi `c72075b` mencakup simpan atomik, izin lampiran, pilot hosted, persiapan deploy dan perbaikan dashboard serta funnel. Commit `7f0e110`, `f3ddb7f`, `f1df0c1`, `3f4c18a`, `78565c0` dan `eeec7db` sudah di-push ke `main`. P02, P05, P06, P08, P09, P11 dan P12 berstatus Done.
- **Verifikasi lokal** Pada `24308ca`, `pnpm verify` lulus dengan 182 tes aplikasi dan validasi roadmap, tes integrasi 81/81. Audit browser sudah dijalankan di 390, 768 dan 1440 px, terang dan gelap. Instalasi dari salinan bersih, migrasi D1 lokal dan Wrangler dry-run belum diulang.
- **VM baru** Ikuti [langkah pengembangan](README.md#local-development). Salin `local.env.example` menjadi `.dev.vars` hanya untuk pengembangan lokal.
- **Produksi** Di-deploy 2026-12-26 dari `8d13677` ke https://edgeform.dicky-suryananda.workers.dev, versi `d60b0154-d48c-4470-886f-df95fae944de`. Migrasi `0003` diterapkan ke `edgeform-db` (bookmark sebelum migrasi `00000001-00000002-0000514d-0abf620b7c20886916c3ca3b8413abe0`), bucket R2 `edgeform-uploads` dibuat. **Login bypass sementara menyala di produksi** atas permintaan pemilik (versi `216ae4c9`, `ENVIRONMENT=development`, `DEV_AUTH_BYPASS=true`), sehingga siapa pun yang tahu email admin bisa masuk sebagai admin. Matikan sebelum ada pengguna atau data nyata: deploy ulang dengan `ENVIRONMENT=production` tanpa `DEV_AUTH_BYPASS`, hapus sesi di tabel `sessions`, lalu pasang Clerk. Uji R2, webhook dan provider nyata masih terbuka. `wrangler.jsonc` di repo masih berisi ID D1 placeholder dan `ADMIN_EMAILS` kosong; isi nilai live sebelum deploy. [Pilot hosted](docs/hosted-pilot.md) terbatas undangan.
- **Berikutnya** Temuan D-7: outline builder menampilkan id field mentah untuk piping. Sumbernya belum ditemukan. Perlu reproduksi di browser. P10 tinggal pemulihan yang teruji (uji restore D1 pada data sintetis, butuh persetujuan untuk remote), alert pemantauan, dan keputusan D-001 tentang respons responden di form pemilik lain. UI laporan dan hapus akun sudah ada. P07 perlu otorisasi akun bersih. P03 dan P04 perlu deploy dan provider nyata.
- **Risiko terbuka** P11: `created_at` baris yang dikirim ulang kini berisi waktu klaim, bukan waktu awal. Reconcile hanya berjalan saat pemilik membuka daftar pengiriman, tidak ada cron. Retry memakai kunci idempotensi, tetapi penerima yang tidak mendukungnya bisa tetap menerima dua kali. P12: impor dua penulisan, bukan satu transaksi. Klien `POST /events` tidak lagi dapat mengirim `submitted`, tetapi `vid` palsu pada submit sungguhan masih terhitung selesai. `submissionGap` tidak dapat mendeteksinya. Tes dashboard lintas halaman memakai batas UTC dan bisa bergeser sehari jika dijalankan tepat saat tengah malam UTC. Hapus akun belum menghapus `respondentEmail` dan `respondentName` pada form milik pemilik lain (D-001). Tab Laporan di 390 px bisa digulir horizontal, karena empat tab tidak muat. Tombol `Impor sebagai draft` dan tombol primer di dark mode memakai teks gelap (`--primary-foreground`), sehingga kontras 5.85:1. Laporan penyalahgunaan memeriksa batas 5 per jam dengan membaca dulu lalu menulis, jadi lonjakan paralel bisa melewati batas. Pesan kesalahan server masih bahasa Inggris. Jika hapus R2 gagal setelah baris D1 terhapus, objek menjadi yatim dan hanya dicatat di log (`upload_object_cleanup_failed`).
## Pekerjaan aktif

Bagian ini diperbarui oleh `pnpm roadmap:sync`. Lihat [semua paket](ROADMAP.md).

<!-- roadmap:active:start -->
| Paket | Status | Branch | Commit | Kriteria | Keputusan terbuka |
|---|---|---|---|---|---|
| [P07](docs/roadmap/P07-deploy-template.md) Template Deploy to Cloudflare | In Progress | `main` | `c72075b` | 1/3 | — |
| [P10](docs/roadmap/P10-hosted.md) Pilot hosted dengan pemilik terisolasi | In Progress | `main` | `c72075b` | 2/3 | D-001 |
| [P13](docs/roadmap/P13-dashboard.md) Dashboard dan akurasi statistik | In Progress | `main` | — | 3/3 | — |
| [P14](docs/roadmap/P14-response-inbox.md) Response Inbox dan pencarian | In Progress | `main` | — | 3/3 | — |
<!-- roadmap:active:end -->

## Keputusan proyek

Lihat [catatan keputusan](docs/decisions/README.md). Push dan deploy produksi memerlukan permintaan eksplisit pemilik repo.

## Log sesi

- 2026-12-26 � P13 dan P14 In Progress. Grafik respons UTC, respons terbaru, peringatan delivery, pencarian lintas form dan status inbox dibuat lokal. Migrasi 0004 diterapkan lokal dengan persetujuan pemilik. `pnpm verify` lulus 187 tes, integrasi shim D1 86 tes. Browser lokal diperiksa di 390/768/1440 px dan dua tema. Produksi belum diubah.
- 2026-12-26 — Riset dashboard di `f269467` dan dokumentasi Tally, Typeform, Fillout. P08 Done 3/3 dan P11 Done 2/2 tetap. Belum diuji di browser. Produksi tidak diubah atau diperiksa ulang.
- 2026-12-26 — Push `8d13677`, migrasi remote `0003`, bucket R2 dibuat, deploy versi `d60b0154`. Cek produksi: halaman 200, `/api/forms` tanpa login 401, dev-login 403. Alur form, unggah file dan login belum diuji di produksi.
- 2026-12-26 — P02, P11 dan P12 ditutup Done dengan commit di `main`. `pnpm verify` lulus 182 tes; integrasi 81/81. Catatan D-6 diperbarui. D-7 masih terbuka. Perubahan dokumen belum di-commit.
- 2026-12-26 — P10 lanjutan lewat subagen: UI laporan penyalahgunaan (tab Laporan di responses), UI hapus akun di menu akun, dan `GET /api/admin/pilot-usage`. Menu akun sebelumnya crash (`MenuGroupContext`), sudah diperbaiki. Tab responses di 390 px tidak lagi melebar. Browser lokal: 390 dan 1440 px, terang dan gelap (tanpa cek keyboard atau pembaca layar); dialog hapus dibatalkan, tidak ditekan. `pnpm verify` lulus 182 tes; integrasi 81/81. P10 tetap In Progress (2/3, D-001 terbuka). Belum di-commit.


## Cara memperbarui

Perbarui checklist, bukti, status dan tanggal di berkas paket. Jalankan `pnpm roadmap:sync` lalu `pnpm roadmap:check`. Perbarui status dan log sesi secara manual di luar penanda otomatis.
