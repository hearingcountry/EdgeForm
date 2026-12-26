---
id: P02
title: Audit mode gelap
status: Review
priority: sedang
phase: 2
wave: 2
depends_on: [P01]
branch: null
commits: []
deployment: "—"
updated: 2026-12-25
---

# P02 — Audit mode gelap

## Tujuan

Memastikan seluruh alur tetap terbaca di desktop dan perangkat seluler.

## Kriteria selesai

- [x] Periksa dashboard setelah login dan builder.
- [x] Periksa halaman respons serta form publik dan simpan hasil audit.

## Bukti verifikasi

| Pemeriksaan | Hasil | Sumber |
|---|---|---|
| Audit mode gelap (browser, server dev lokal dengan data uji) | Dashboard, builder, respons dan form publik diperiksa di 390, 768 dan 1440 px, terang dan gelap. Lima temuan (D-1 sampai D-5: kontras, tata letak header builder, status simpan) diperbaiki dan diperiksa ulang. Tersisa D-6: tombol primer mode gelap 3,43:1 (token Electric Violet, perlu keputusan pemilik). Rincian dan ID di tabel temuan. | [Audit mode gelap](../audit/dark-mode.md) |
| Browser pada 390, 768 dan 1440 px, tema terang dan gelap | Dijalankan. Pengukuran kontras, overflow dan geometri melalui DOM; tidak ada pemeriksaan visual mata. Dialog impor, fokus keyboard dan pembacaan layar belum. | [Audit mode gelap](../audit/dark-mode.md) |
| Inspeksi kode warna hard-coded di `src/client` (di luar `index.css`) | 269 baris hit, terbanyak di `landing.css`. Hanya inventaris kode, belum terverifikasi visual. | [Inventaris](../audit/dark-mode.md) |
