---
id: P10
title: Pilot hosted dengan pemilik terisolasi
status: In Progress
priority: sedang
phase: 3
wave: 2
depends_on: [P05, P06, P08]
branch: main
commits: ["c72075b"]
deployment: "—"
updated: 2026-12-26
---

# P10 — Pilot hosted dengan pemilik terisolasi

Usulan dari [audit EdgeForm](../audit/README.md) · U01, C01. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Uji pembuat mandiri secara terbatas tanpa membuka admin instalasi ke semua pengguna.

## Kriteria selesai

- [x] Tampilkan pilihan layanan dan instalasi mandiri yang sesuai kemampuan aktual. Pengguna undangan mendapat langkah berikut yang jelas.
- [x] Dua pemilik dapat menerbitkan form masing-masing. Uji isolasi respons, file, analitik, ekspor dan konfigurasi.
- [ ] Terapkan batas pemakaian, laporan penyalahgunaan, penghapusan akun, pemulihan dan pemantauan sebelum pendaftaran terbuka.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| c72075b | Pilot terbatas undangan. Uji dua pembuat, otorisasi dan batas jumlah form lulus. Batas bersifat lunak. Penanganan laporan dan penghapusan akun masih manual. | [Tes pilot](../../tests/integration/release.test.ts) dan [operasi](../hosted-pilot.md) |
| Belum dikomit | Batas respons (1.000 per form) dan berkas (25 MiB per form) menjadi keras: pemeriksaan berada dalam pernyataan insert yang sama. Uji 5 kiriman serentak di kursi terakhir menghasilkan 1 sukses dan 4 ditolak (403). Uji 4 unggahan 512 KiB serentak di sisa 1 MiB menghasilkan 2 sukses dan 2 ditolak (413). Tanpa gerbang, semua sukses. Hasil dari tes Node dengan shim D1, belum di D1 jarak jauh. | [Tes batas respons dan berkas](../../tests/integration/pilot-limits.test.ts) dan [operasi](../hosted-pilot.md) |
| Belum dikomit | Batas form menjadi keras dan atomik dengan insert (batch D1). Uji 5 pembuatan serentak di atas kuota menghasilkan 1 sukses dan 4 gagal; tanpa gerbang, semua 5 sukses. Endpoint `DELETE /api/auth/users/:id` dengan konfirmasi menghapus form, respons, unggahan D1 dan objek R2 pemilik; pemilik lain tidak berubah. Laporan penyalahgunaan butuh tabel baru (migrasi disetujui pemilik). Pemulihan dan pemantauan belum dibangun. | [Tes penghapusan akun](../../tests/integration/account-deletion.test.ts), [tes batas form](../../tests/integration/pilot-limits.test.ts) dan [operasi](../hosted-pilot.md) |
| Belum dikomit | Laporan penyalahgunaan: tabel `abuse_reports` (migrasi 0003, diterapkan ke D1 lokal). `POST /api/f/:slug/report` menyimpan laporan dan membatasi 5 per IP per form per jam; respons selalu 202. `GET` dan `PATCH /api/forms/:id/reports` hanya untuk pemilik atau admin. Lulus di tes Node dengan shim D1; belum di D1 jarak jauh atau Worker lokal. Antrean peninjauan, notifikasi dan kebijakan retensi belum dibangun. | [Tes laporan](../../tests/integration/abuse-reports.test.ts) dan [operasi](../hosted-pilot.md) |
| Belum dikomit | Antarmuka laporan: tab Laporan di halaman responses memuat daftar dan tombol Tandai ditinjau, Abaikan dan Buka kembali. Uji browser lokal di 390 px dan 1440 px, mode terang dan gelap: tombol mengubah status di server dan muncul toast. Di 390 px halaman tidak melebar (tab list digulir horizontal). Belum diuji: fokus keyboard dan pembaca layar. | [Panel laporan](../../src/client/features/reports/components/abuse-reports-panel.tsx) dan [operasi](../hosted-pilot.md) |
| Belum dikomit | Hapus akun di menu akun: dialog wajib mengetik DELETE sebelum tombol aktif. Uji browser hanya membuka dialog dan membatalkannya pada akun admin lokal, tidak menekan hapus. Menu akun sebelumnya crash (`MenuGroupContext is missing`) saat dibuka karena label tanpa grup; sudah diperbaiki di komponen menu bersama. | [Dialog hapus akun](../../src/client/features/auth/components/delete-account-dialog.tsx) dan [tes penghapusan akun](../../tests/integration/account-deletion.test.ts) |
| Belum dikomit | Pemantauan: `GET /api/admin/pilot-usage` hanya untuk operator. Mengembalikan jumlah form, pemilik, respons, file, pending deletion dan status pengiriman. Umur pending deletion dan jumlah sweep yang gagal belum bisa diberikan. Tes integrasi lulus. | [Tes pemantauan](../../tests/integration/pilot-usage.test.ts) dan [operasi](../hosted-pilot.md) |

## Keputusan terbuka

| ID | Keputusan | Status |
|---|---|---|
| D-001 | Saat akun dihapus, respons responden pada form pemilik lain tidak disentuh. Perlu diputuskan apakah data itu dihapus, disamarkan, atau dibiarkan dengan dasar hukum dan kebijakan retensi. | Terbuka |
