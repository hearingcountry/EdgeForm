---
id: P03
title: Deploy pertama ke Cloudflare
status: Backlog
priority: tinggi
phase: 3
wave: 2
depends_on: [P05, P06]
branch: null
commits: []
deployment: "—"
updated: 2026-12-25
---

# P03 — Deploy pertama ke Cloudflare

## Tujuan

Menyiapkan instalasi produksi setelah pemilik meminta deploy.

Periksa hasil [audit](../audit/README.md) sebelum rilis. P03 mencakup instalasi operator. Pengujian template untuk pengguna lain dicatat terpisah di [P07](P07-deploy-template.md).

## Kriteria selesai

- [ ] Siapkan D1, migrasi, binding UPLOADS dan rahasia Worker.
- [ ] Catat versi Worker yang terbit dan verifikasi unggah serta unduh di R2.

## Bukti verifikasi

| Pemeriksaan | Hasil | Sumber |
|---|---|---|
| Deploy pertama ke Cloudflare | Belum diverifikasi. | [Catatan awal](../archive/PROGRESS-2026-12.md) |
