---
id: P02
title: Audit mode gelap
status: Backlog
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

- [ ] Periksa dashboard setelah login dan builder.
- [ ] Periksa halaman respons serta form publik dan simpan hasil audit.

## Bukti verifikasi

| Pemeriksaan | Hasil | Sumber |
|---|---|---|
| Audit mode gelap | Belum diverifikasi. | [Catatan awal](../archive/PROGRESS-2026-12.md) |
| Browser pada 390, 768 dan 1440 px, tema terang dan gelap | Tidak dijalankan. `preview_open` gagal dua kali karena library sistem hilang (libatk, libgbm, libXfixes, dll.); instalasi memerlukan `sudo` dan tidak dijalankan. Tidak ada alat browser lain yang tersedia. | Log sesi ini |
| Inspeksi kode warna hard-coded di `src/client` (di luar `index.css`) | 269 baris hit, terbanyak di `landing.css`. Hanya inventaris kode, belum terverifikasi visual. | [Inventaris](../audit/dark-mode.md) |
