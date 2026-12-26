---
id: P05
title: Simpan dan terbitkan versi yang konsisten
status: Done
priority: tinggi
phase: 2
wave: 1
depends_on: [P01]
branch: main
commits: ["c72075b", "f1df0c1"]
deployment: "—"
updated: 2026-12-25
---

# P05 — Simpan dan terbitkan versi yang konsisten

Usulan dari [audit EdgeForm](../audit/README.md) · F01, F02, U02. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Pertahankan edit terbaru meski respons jaringan datang terlambat.

## Kriteria selesai

- [x] Tes simpan B lalu edit C membuktikan C tetap ada dan tersimpan setelah refresh.
- [x] Publikasi yang gagal tidak mengubah versi publik. Dua tab tidak saling menimpa tanpa pemberitahuan.
- [x] Uji pemulihan draf saat versi atau akun berubah dan ekspor jawaban lama.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| c72075b | Tes revisi, pemuatan ulang dari API dan rollback lulus. Verifikasi dua tab nyata di browser masih terbuka. | [Tes revisi](../../tests/integration/release.test.ts) |
| Pemulihan draf dan ekspor historis (tes integrasi API, 3 kasus, data sintetis, belum di browser) | Versi berubah: PATCH basi ditolak 409 `FORM_CHANGED`, versi tersimpan dan field tidak berubah, lalu draf diterapkan ulang setelah muat ulang. Akun berubah: kreator lain mendapat 403 untuk baca, ubah dan ekspor; pemilik masuk lagi dan draf tetap sama. Ekspor CSV dan JSON tetap memuat jawaban versi lama setelah field diganti nama dan dihapus (diarsipkan). Lulus. | [Tes pemulihan draf](../../tests/integration/draft-recovery.test.ts) |
| Simpan di builder di browser (lokal, 1440 px): badge "Saved" → "Unsaved" setelah ubah judul → tombol Save nonaktif setelah klik → "Saved"; judul tetap setelah muat ulang | Lulus. Dua tab belum diuji. | Log sesi ini (browser) |
