---
id: P08
title: Dashboard, analitik dan ekspor sesuai batas D1
status: Done
priority: tinggi
phase: 3
wave: 1
depends_on: [P01]
branch: main
commits: ["7f0e110", "3f4c18a"]
deployment: "—"
updated: 2026-12-25
---

# P08 — Dashboard, analitik dan ekspor sesuai batas D1

Usulan dari [audit EdgeForm](../audit/README.md) · F08, F11. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Jaga agar biaya dan ukuran pemrosesan mengikuti rentang yang diminta.

## Kriteria selesai

- [x] Uji dua pemilik dengan 99, 100 dan 101 form. Tidak ada query melebihi batas parameter D1.
- [x] Hitungan dashboard tetap tepat lintas halaman. Analitik memiliki rentang waktu yang jelas.
- [x] Bandingkan kelengkapan ekspor dan biaya baca pada 0, 100 dan 10.000 respons sintetis.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| c72075b | Subquery owner menghasilkan maksimum dua parameter hingga 101 form milik satu akun. Uji gabungan dua pemilik pada skala tersebut dan ekspor besar masih terbuka. | [Simulasi](../audit/reproduce.mjs) |
| Kriteria 1: dua pemilik 99/100/101 form | Daftar form tiap pemilik berisi jumlah tepat dan tidak memuat form pemilik lain. Maksimum 2 parameter terikat per pernyataan dan 8 pernyataan untuk 99, 100 dan 101 form. Lulus, 3 kasus. | [scale-dashboard.test.ts](../../tests/integration/scale-dashboard.test.ts) |
| Kriteria 2: halaman respons | 60 respons dengan waktu sama dibagi 3 halaman: total 60 di setiap halaman, 60 id unik. Pemilik lain menerima 403. Lulus. | [scale-dashboard.test.ts](../../tests/integration/scale-dashboard.test.ts) |
| Kriteria 2: hitungan lintas halaman | Respons 50 (2 halaman) dan 51 (3 halaman) pada 25 per halaman: setiap halaman membawa total yang sama, id unik, halaman setelah akhir kosong. Daftar form 100 dan 101 memuat setiap form sekali, total respons sama dengan jumlah per form. Daftar form belum dipaginasi. Lulus, 5 kasus. | [dashboard-counts.test.ts](../../tests/integration/dashboard-counts.test.ts) |
| Kriteria 2: rentang analitik | Total seumur hidup 5 respons. Timeline 14 hari UTC hanya memuat 2 respons terbaru. Batas awal jendela: satu milidetik sebelum tidak dihitung, satu milidetik sesudah dihitung. Label UI "Last 14 Days" dan rentang tanggal UTC diperiksa di kode. Verifikasi browser pada 390, 768 dan 1440 px belum dilakukan. | [scale-dashboard.test.ts](../../tests/integration/scale-dashboard.test.ts), [dashboard-counts.test.ts](../../tests/integration/dashboard-counts.test.ts), [responses-analytics.tsx](../../src/client/features/responses/components/responses-analytics.tsx) |
| Kriteria 3: ekspor lengkap | CSV dan JSON memuat setiap respons dengan id unik. Analitik sama dengan jumlah ekspor. Ekspor dibaca per 500 baris. Lulus, 4 kasus termasuk 1.200 waktu sama. | [scale-export.test.ts](../../tests/integration/scale-export.test.ts) |
| Kriteria 2 di browser (lokal, 1440 px): label "Submissions — Last 14 Days 2026-12-13 to 2026-12-26 (UTC days)" dan "3 in 14d" saat 3 respons; hitungan dashboard "Showing 2 of 2 forms", "Across 2 forms", total respons 5 untuk 2 form, cocok dengan halaman respons | Lulus di 1440 px. 390 dan 768 px belum. | Log sesi ini (browser) |

Pengukuran satu kali pada Node dengan shim D1 (`node:sqlite`). "Baris dibaca" adalah baris yang dikembalikan shim, bukan `rows_read` yang ditagih D1. Waktu dalam milidetik.

| Respons | Titik akhir | Diekspor (unik) | Pernyataan | Baris dibaca | Maks. parameter | Waktu (ms) | Ukuran (byte) |
|---|---|---|---|---|---|---|---|
| 0 | CSV | 0 (0) | 4 | 3 | 2 | 9 | 78 |
| 0 | JSON | 0 (0) | 3 | 2 | 2 | 6 | 128 |
| 0 | Analitik | 0 | 4 | 3 | 2 | 8 | 620 |
| 0 | Baca satu kali (acuan) | 0 | 1 | 0 | 1 | 1 | 2 |
| 100 | CSV | 100 (100) | 4 | 103 | 2 | 6 | 4.562 |
| 100 | JSON | 100 (100) | 3 | 102 | 2 | 11 | 20.313 |
| 100 | Analitik | 100 | 4 | 103 | 2 | 6 | 633 |
| 100 | Baca satu kali (acuan) | 100 | 1 | 100 | 1 | 2 | 28.085 |
| 10.000 | CSV | 10.000 (10.000) | 24 | 10.003 | 4 | 137 | 487.866 |
| 10.000 | JSON | 10.000 (10.000) | 23 | 10.002 | 4 | 139 | 2.057.919 |
| 10.000 | Analitik | 10.000 | 24 | 10.003 | 4 | 80 | 637 |
| 10.000 | Baca satu kali (acuan) | 10.000 | 1 | 10.000 | 1 | 56 | 2.847.789 |

Ukuran acuan dihitung sebagai JSON dari baris, bukan CSV. Pembacaan bertahap menambah 22 pernyataan dibanding satu baca, tetapi jumlah baris yang dibaca hampir sama. Di D1 remote, setiap pernyataan menambah satu perjalanan jaringan. Ukuran halaman 500 belum diuji terhadap batas hasil kueri D1.

Belum diuji: D1 remote (`rows_read`, batas hasil kueri, latensi), R2 dan tampilan browser untuk label analitik. Kriteria 2 dicentang berdasarkan tes integrasi dan pemeriksaan kode label; verifikasi browser label dan hitungan hanya di 1440 px (baris browser di atas); 390 dan 768 px belum dilakukan.
