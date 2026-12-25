---
id: P08
title: Dashboard, analitik dan ekspor sesuai batas D1
status: In Progress
priority: tinggi
phase: 3
wave: 1
depends_on: [P01]
branch: main
commits: ["c72075b"]
deployment: "—"
updated: 2026-12-25
---

# P08 — Dashboard, analitik dan ekspor sesuai batas D1

Usulan dari [audit EdgeForm](../audit/README.md) · F08, F11. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Jaga agar biaya dan ukuran pemrosesan mengikuti rentang yang diminta.

## Kriteria selesai

- [ ] Uji dua pemilik dengan 99, 100 dan 101 form. Tidak ada query melebihi batas parameter D1.
- [ ] Hitungan dashboard tetap tepat lintas halaman. Analitik memiliki rentang waktu yang jelas.
- [ ] Bandingkan kelengkapan ekspor dan biaya baca pada 0, 100 dan 10.000 respons sintetis.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| c72075b | Subquery owner menghasilkan maksimum dua parameter hingga 101 form milik satu akun. Uji gabungan dua pemilik pada skala tersebut dan ekspor besar masih terbuka. | [Simulasi](../audit/reproduce.mjs) |
