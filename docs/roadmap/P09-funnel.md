---
id: P09
title: Akurasi funnel dan cakupan ringkasan AI
status: Done
priority: sedang
phase: 2
wave: 2
depends_on: [P01]
branch: main
commits: ["f3ddb7f", "78565c0"]
deployment: "—"
updated: 2026-12-25
---

# P09 — Akurasi funnel dan cakupan ringkasan AI

Usulan dari [audit EdgeForm](../audit/README.md) · F09, F10, F13. Lihat [strategi produk](../audit/market.md) dan [rancangan instalasi](../audit/delivery.md).

## Tujuan

Bedakan kunjungan, jawaban dan kiriman terverifikasi.

## Kriteria selesai

- [x] Tab yang kembali dan selesai tidak dihitung sebagai keluar akhir. Uji percabangan dan pertanyaan opsional.
- [x] Rekonsiliasi submit di server dengan statistik sesi. Jelaskan cakupan embed dan preview.
- [x] Ringkasan menampilkan cakupan sampel, pilihan field dan status usang setelah perubahan data.

## Cakupan pengukuran

- **Dihitung** — Kunjungan ke rute publik, termasuk iframe yang memuat rute yang sama. Klien mengirim `opened`, `started` dan `abandoned` ke `POST /api/f/:slug/events`. Server mencatat `submitted` saat kiriman berhasil, dengan `vid` pada request submit. Jika browser memblokir `sessionStorage` (sering terjadi pada iframe lintas situs), kunjungan tidak dilacak tetapi kiriman tetap tersimpan. Selisih itu tampil sebagai kiriman tanpa sesi.
- **Tidak dihitung** — Preview di builder (`embedded`) tidak mengirim event dan tidak menyimpan kiriman. Form draft diabaikan oleh server.
- **Rekonsiliasi** — Panel funnel menampilkan `submissions` (kiriman tersimpan) dan `submissionGap` (kiriman dikurangi sesi selesai). Selisih positif berarti ada kiriman tanpa sesi terlacak, misalnya telemetri gagal atau diblokir. Selisih negatif berarti ada sesi selesai tanpa kiriman tersimpan, misalnya respons yang sudah dihapus. Endpoint `POST /events` menolak `submitted` dari klien (400), sehingga `completed` hanya bertambah lewat jalur submit server. Klien yang mengirim submit sah dengan `vid` palsu tetap menambah `completed`. Selisih negatif adalah cara mendeteksinya.
- **Tab kembali** — Sesi dihitung `abandoned` hanya jika milestone terakhirnya adalah `abandoned`. Sesi yang kembali dan masih menjawab tidak dihitung keluar akhir.

## Cakupan ringkasan AI

- **Cakupan** — Ringkasan menyimpan jumlah respons yang dikirim ke model (`sampleSize`), jumlah jawaban setelah batas 200 (`answerCount`), total respons saat dibuat (`responseCount`), dan waktu kiriman terbaru (`latestSubmittedAt`). Snapshot ini disimpan di kolom JSON `forms.ai_summary`, tanpa migrasi.
- **Pilihan field** — Ringkasan memakai semua field yang terjawab di sampel, dan UI menampilkan labelnya. Belum ada pemilih field.
- **Usang** — Dihitung saat dibaca. Ringkasan usang jika jumlah respons atau kiriman terbaru berbeda dari snapshot. Ringkasan lama tanpa snapshot juga dianggap usang. Edit jawaban yang tidak mengubah jumlah atau waktu kiriman terbaru tidak membuat ringkasan usang.

## Bukti verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| c72075b | Regresi pindah tab lalu submit lulus. Analitik cabang, cakupan embed, dan ringkasan AI belum selesai. | [Tes funnel](../../tests/funnel-analytics.test.ts) |
| Tab kembali, pertanyaan opsional, cabang, rekonsiliasi (unit) | `pnpm exec vitest run tests/funnel-analytics.test.ts`: 12/12 lulus | [Tes funnel](../../tests/funnel-analytics.test.ts) |
| Rekonsiliasi kiriman tersimpan dan `vid` pada submit (integrasi, D1 shim Node) | `pnpm exec vitest run --config vitest.integration.config.ts tests/integration/funnel-reconciliation-api.test.ts`: lulus | [Tes integrasi](../../tests/integration/funnel-reconciliation-api.test.ts) |
| Keputusan: `submitted` ditolak di `POST /events` (schema `funnelEventRequestSchema`), hanya jalur submit server yang mencatat selesai. Dipilih karena paling kecil; tidak ada perubahan skema D1. | `pnpm exec vitest run tests/funnel-analytics.test.ts`: 13/13 lulus. `pnpm exec vitest run --config vitest.integration.config.ts tests/integration/funnel-reconciliation-api.test.ts tests/integration/public-form-api.test.ts`: 10/10 lulus (400 untuk `submitted` palsu, `completed` tetap 0, lalu submit sah menjadikan 1) | [Tes funnel](../../tests/funnel-analytics.test.ts), [Tes integrasi](../../tests/integration/funnel-reconciliation-api.test.ts) |
| Status usang dan cakupan (unit) | `pnpm exec vitest run tests/ai-summary-stale.test.ts`: lulus | [Tes usang](../../tests/ai-summary-stale.test.ts) |
| Ringkasan usang setelah respons baru, lalu segar setelah ringkas ulang (integrasi, provider OpenAI-compatible tiruan) | `pnpm exec vitest run --config vitest.integration.config.ts tests/integration/ai-summary-stale-api.test.ts tests/integration/ai-api.test.ts`: 4/4 lulus | [Tes integrasi AI](../../tests/integration/ai-summary-stale-api.test.ts) |
| Ringkasan AI usang dan cakupan di browser (lokal, provider OpenAI-compatible tiruan, 1440 px) | Setelah respons ke-4, ringkasan dari 3 respons menampilkan badge "Usang", "Dibuat dari 3 respons (3 jawaban). Form memiliki 3 respons saat dibuat.", "Field: Nama", dan "Respons berubah sejak ringkasan dibuat. Ringkas ulang untuk memperbarui." | Log sesi ini (browser) |
| Baris rekonsiliasi funnel di browser (lokal, 1440 px) | Tab Funnel: "4 kiriman tersimpan. 4 kiriman tanpa sesi terlacak (telemetri gagal atau diblokir browser)." Kiriman dibuat lewat API tanpa event funnel, jadi selisih ini sesuai. Tab kembali dan kiriman dari browser belum diuji. | Log sesi ini (browser) |

Belum diuji: browser (`visibilitychange`, iframe lintas situs, `sessionStorage` diblokir, preview builder, badge usang di layar sempit dan mode gelap). Provider AI nyata belum dipanggil. Pengiriman dengan `vid` diverifikasi lewat request server, belum lewat browser.

