---
id: P09
title: Akurasi funnel dan cakupan ringkasan AI
status: In Progress
priority: sedang
phase: 2
wave: 2
depends_on: [P01]
branch: main
commits: ["c72075b"]
deployment: "—"
updated: 2026-12-25
---

# P09 — Akurasi funnel dan cakupan ringkasan AI

Usulan dari [audit EdgeForm](../audit/README.md) · F09, F10, F13. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Bedakan kunjungan, jawaban dan kiriman terverifikasi.

## Kriteria selesai

- [ ] Tab yang kembali dan selesai tidak dihitung sebagai keluar akhir. Uji percabangan dan pertanyaan opsional.
- [ ] Rekonsiliasi submit di server dengan statistik sesi. Jelaskan cakupan embed dan preview.
- [ ] Ringkasan menampilkan cakupan sampel, pilihan field dan status usang setelah perubahan data.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| c72075b | Regresi pindah tab lalu submit lulus. Analitik cabang, cakupan embed, dan ringkasan AI belum selesai. | [Tes funnel](../../tests/funnel-analytics.test.ts) |
