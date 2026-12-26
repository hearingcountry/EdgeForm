---
id: P12
title: Eksperimen ekspor dan impor desain form
status: Review
priority: sedang
phase: 3
wave: 3
depends_on: [P05, P06]
branch: null
commits: []
deployment: "—"
updated: 2026-12-25
---

# P12 — Eksperimen ekspor dan impor desain form

Usulan dari [audit EdgeForm](../audit/README.md) · Eksperimen portabilitas. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Uji perpindahan desain antara layanan dan instalasi pribadi tanpa menyalin data responden.

## Kriteria selesai

- [x] Format berversi mengecualikan jawaban, secret, identitas, lampiran dan konfigurasi koneksi privat.
- [x] Tiga template dapat diimpor sebagai draft dengan referensi field, logika dan piping yang benar.
- [x] Tampilkan laporan kompatibilitas sebelum impor dan uji ulang kedua mode player.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| Tes format, laporan dan template (Vitest) | Lulus 6/6 | `tests/portable-format.test.ts` |
| Tes API ekspor, template, laporan, impor dan mode Classic/Conversational (Vitest integrasi) | Lulus 17/17 | `tests/integration/portable-import.test.ts` |
| Pemeriksaan tipe (`pnpm typecheck`) | Lulus | — |
| Build Worker dengan impor JSON template | Belum diverifikasi | — |
| Uji browser dan alur UI impor | Belum diverifikasi (tidak ada UI pada paket ini) | — |
| Commit | Belum di-commit | — |
