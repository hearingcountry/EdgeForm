---
id: P06
title: Akses pemilik dan siklus hidup lampiran
status: In Progress
priority: tinggi
phase: 2
wave: 1
depends_on: [P01]
branch: main
commits: ["c72075b"]
deployment: "—"
updated: 2026-12-25
---

# P06 — Akses pemilik dan siklus hidup lampiran

Usulan dari [audit EdgeForm](../audit/README.md) · F03, F04, F06, F07. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Pastikan respons, lampiran dan hak pembuat tetap konsisten sepanjang siklus form.

## Kriteria selesai

- [x] Pencabutan akses berlaku pada sesi aktif dan matriks pemilik A/B lulus.
- [x] Izin upload mengikuti status form dan syarat login. File privat hanya dapat dibuka pihak berhak.
- [x] Uji kegagalan saat mengaitkan file dan retry submit tanpa duplikasi.
- [x] Uji penghapusan respons serta pembersihan unggahan sementara pada D1 dan R2.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| c72075b | Tes izin pemilik, role lama, file sekali pakai, penghapusan dan retry pembersihan lulus dengan SQLite dan R2 tiruan. R2 remote belum diuji. | [Tes file](../../tests/integration/uploads-api.test.ts) dan [akses](../../tests/integration/release.test.ts) |
