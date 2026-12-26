---
id: P14
title: Response Inbox dan pencarian
status: Done
priority: tinggi
phase: 3
wave: 3
depends_on: [P08]
branch: main
commits: ["7c83ea8"]
deployment: Live
deploy_ref: a553a685-a58f-42ed-a51e-9023b331e569
updated: 2026-12-26
---

# P14 — Response Inbox dan pencarian

## Tujuan

Bantu pemilik mencari dan menindaklanjuti respons secara andal.

## Kriteria selesai

- [x] Pencarian lintas halaman dan filter periode bekerja di server dengan izin pemilik.
- [x] Inbox menyimpan status dibaca, bintang dan selesai per respons.
- [x] Uji respons dan pencarian di browser pada 390, 768 dan 1440 px, terang dan gelap.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| Pencarian dan status inbox | Tes integrasi dengan 51 respons, penyimpanan status dan penolakan pemilik lain lulus pada shim D1. Filter tujuh hari dan isolasi pemilik diuji dengan shim D1. | [dashboard-counts.test.ts](../../tests/integration/dashboard-counts.test.ts) |
| Browser lokal | Tabel respons 390, 768 dan 1440 px, terang dan gelap: kontrol dan lebar halaman diperiksa. Pencarian dan status dibaca, bintang, selesai dicoba lalu status dikembalikan. Tautan hasil pencarian global membuka tabel dengan kata pencarian. | ego-browser, 2026-12-26 |
| Batas | Tabel pada 390 px memerlukan gulir horizontal. Pencarian global menampilkan maksimal 25 hasil dan membaca JSON jawaban. Pembaca layar dan D1 remote belum diuji. | — |

Migrasi 0004 dibuat atas persetujuan pemilik dan diterapkan pada D1 lokal. Migrasi produksi diterapkan 2026-12-26.
