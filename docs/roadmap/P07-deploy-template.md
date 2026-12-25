---
id: P07
title: Template Deploy to Cloudflare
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

# P07 — Template Deploy to Cloudflare

Usulan dari [audit EdgeForm](../audit/README.md) · F05, C01. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Siapkan template yang dapat dijalankan dari akun bersih. Uji remote hanya dalam lingkup yang diizinkan.

## Kriteria selesai

- [x] Template membedakan konfigurasi lokal dan produksi. Migrasi menggunakan binding DB dan mendahului aktivasi.
- [ ] Uji akun bersih dengan nama DB berbeda hingga login pemilik, publikasi, submit dan ekspor tanpa provider opsional.
- [ ] Ulangi deploy tanpa kehilangan data atau mengganti secret. Dokumentasikan callback OAuth, pemulihan dan waktu nyata.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| c72075b | Build bersih, migrasi D1 lokal dan Wrangler dry-run lulus. Perintah template perlu dipilih di wizard. Uji akun Cloudflare dan callback Google masih terbuka. | [Panduan](../../README.md#deploy-to-cloudflare) |
