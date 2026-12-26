---
id: P11
title: Pengiriman webhook dan email yang dapat dipulihkan
status: Review
priority: sedang
phase: 3
wave: 2
depends_on: [P06]
branch: null
commits: []
deployment: "—"
updated: 2026-12-25
---

# P11 — Pengiriman webhook dan email yang dapat dipulihkan

Usulan dari [audit EdgeForm](../audit/README.md) · F12. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Pastikan gangguan provider dapat ditangani setelah respons tersimpan.

## Kriteria selesai

- [x] Uji pekerjaan tertunda dan rekonsiliasi setelah timeout atau Worker berhenti.
- [x] Pemilik bisa meninjau status dan mengulang pengiriman tanpa menggandakan efek pada penerima yang mendukung deduplikasi.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| Implementasi | Belum diverifikasi | — |
| Rekonsiliasi: baris `pending` lama dikirim ulang, `attempts` bertambah, status akhir `delivered` atau `failed` (tanpa Worker, provider tiruan) | Lulus | `tests/integration/deliveries-recovery.test.ts` |
| Timeout berulang berakhir `failed` dengan `attempts` 1 + 3 | Lulus | `tests/integration/deliveries-recovery.test.ts` |
| Pemilik mengulang webhook gagal dengan `Idempotency-Key` yang sama dengan id pengiriman; pengiriman `delivered` ditolak 409 | Lulus | `tests/integration/deliveries-recovery.test.ts` |
| Email Resend: ulang memakai id yang sama; `delivered` tidak dikirim lagi; akses admin lain ditolak 403 | Lulus | `tests/integration/deliveries-recovery.test.ts` |
| Dua daftar pengiriman bersamaan untuk satu baris stale: webhook terkirim sekali (tanpa klaim: dua kali) | Lulus | `tests/integration/deliveries-recovery.test.ts` |
| Regresi tanda tangan dan API automation | Lulus | `tests/automation-signature.test.ts`, `tests/integration/automation-api.test.ts` |
| Penerima nyata yang mendeduplikasi `Idempotency-Key` | Belum diuji | — |
| Tombol tinjau dan ulang di UI Responses/Automation | Belum diverifikasi (API saja; `src/client/**` di luar paket ini) | — |
| Rekonsiliasi terjadwal (cron) | Belum ada; berjalan saat pemilik membuka daftar pengiriman | — |
