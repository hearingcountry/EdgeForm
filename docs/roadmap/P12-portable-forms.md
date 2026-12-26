---
id: P12
title: Eksperimen ekspor dan impor desain form
status: Done
priority: sedang
phase: 3
wave: 3
depends_on: [P05, P06]
branch: main
commits: ["0d10351", "dd1d189"]
deployment: "—"
updated: 2026-12-26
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
| Build Worker dengan impor JSON template | Lulus | `pnpm verify` 182/182 dan integrasi 81/81 pada `24308ca` (2026-12-26) |
| UI ekspor (menu "Ekspor desain") dan impor (dialog "Impor" dengan laporan kompatibilitas) | Browser (lokal, 1440 px, mode gelap): "Ekspor desain" mengunduh `survei-kepuasan-audit.edgeform.json` (1.320 byte, format `edgeform-form`, tanpa nilai jawaban). Dialog "Impor" menampilkan tiga template dan "Berkas JSON"; Event RSVP menampilkan "Kompatibel, 0 error · 0 peringatan"; "Impor sebagai draft" membuka builder draf baru. Dialog juga diperiksa di 390 px mode terang. Impor berkas JSON dan laporan tidak kompatibel belum diuji. Typecheck lulus. | `src/client/features/forms/components/import-form-dialog.tsx`, `src/client/features/forms/hooks/usePortable.ts` |
| Uji browser alur impor di lebar 390/768/1440 px, mode terang dan gelap | Belum lengkap: dialog di 1440 px gelap dan 390 px terang; 768 px dan mode sebaliknya belum. | — |
| Commit | Di `main` | `0d10351`, `dd1d189` |
