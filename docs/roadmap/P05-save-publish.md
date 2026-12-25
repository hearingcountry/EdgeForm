---
id: P05
title: Simpan dan terbitkan versi yang konsisten
status: Backlog
priority: tinggi
phase: 2
wave: 1
depends_on: [P01]
branch: null
commits: []
deployment: "—"
updated: 2026-12-25
---

# P05 — Simpan dan terbitkan versi yang konsisten

Usulan dari [audit EdgeForm](../audit/README.md) · F01, F02, U02. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Pertahankan edit terbaru meski respons jaringan datang terlambat.

## Kriteria selesai

- [ ] Tes simpan B lalu edit C membuktikan C tetap ada dan tersimpan setelah refresh.
- [ ] Publikasi yang gagal tidak mengubah versi publik. Dua tab tidak saling menimpa tanpa pemberitahuan.
- [ ] Uji pemulihan draf saat versi atau akun berubah dan ekspor jawaban lama.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| Implementasi | Belum diverifikasi | — |
