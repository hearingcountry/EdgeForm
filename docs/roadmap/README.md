# Roadmap: detail per paket

Satu berkas per paket: `P00-…md` sampai `P99-…md`. Berkas ini adalah **sumber kebenaran** untuk status, checklist, dan bukti setiap paket. Ringkasan dibuat dari sini:

- [ROADMAP.md](../../ROADMAP.md): ringkasan semua paket (dibuat oleh `pnpm roadmap:sync`).
- Tabel "Pekerjaan aktif" di [PROGRESS.md](../../PROGRESS.md) (dibuat oleh `pnpm roadmap:sync`).

Jangan mengedit ringkasan itu dengan tangan. Ubah berkas paket, lalu jalankan:

```bash
pnpm roadmap:sync     # tulis ROADMAP.md dan tabel pekerjaan aktif di PROGRESS.md
pnpm roadmap:check    # validasi aturan (lihat di bawah)
pnpm roadmap          # ringkasan per status dan per fase
pnpm roadmap:show P03 # detail satu paket
pnpm roadmap:next     # paket Backlog yang dependensinya sudah Done atau Review
```

Lihat [catatan awal EdgeForm](../archive/PROGRESS-2026-12.md). Gunakan `pnpm session:start` untuk ringkasan Git dan progres, `pnpm roadmap:test` untuk tes parser, atau `pnpm session:start --verify` untuk pemeriksaan lengkap.

## Front matter

Setiap berkas paket dimulai dengan blok YAML sederhana. Parser hanya mendukung `kunci: nilai`, `kunci: [a, b]`, `kunci: null`, dan nilai dalam tanda kutip.

| Kunci | Isi | Nilai yang valid |
|---|---|---|
| `id` | Kode paket, dua digit | `P00` … `P99` (unik) |
| `title` | Judul singkat | teks |
| `status` | Status kerja | `Backlog`, `In Progress`, `Blocked`, `Review`, `Done`, `Paused`, `Cancelled` |
| `priority` | Prioritas | `tinggi`, `sedang`, `rendah` |
| `phase` | Nomor fase roadmap | `1` … `3` |
| `wave` | Gelombang paralel | `1` … `3` |
| `depends_on` | Paket yang harus selesai dulu | `[P01, P02]` atau `[]` (harus ada di roadmap) |
| `branch` | Branch atau worktree tempat pekerjaan dilakukan | nama branch, atau `null` |
| `commits` | Commit yang terkait | `["537f355", "e52ce67"]` atau `[]` |
| `deployment` | Status deployment | `"—"`, `Pending`, `Live`, `Failed`, `Rolled back` |
| `deploy_ref` | Opsional. Versi Workers atau bukti deployment | wajib jika `deployment` `Live` |
| `blocked_reason` | Opsional. Alasan paket diblokir | wajib jika `status` `Blocked` |
| `updated` | Tanggal terakhir diubah | `YYYY-MM-DD` |

Status "Review" dipakai untuk implementasi lokal di branch yang belum digabung ke `main`.

## Checklist

- `- [ ]` belum selesai. `- [x]` sudah selesai dan terbukti.
- Bagian **Kriteria selesai** menentukan progres paket dan syarat `Done`.
- **Tanpa bukti, jangan centang.** Tulis buktinya di tabel "Bukti verifikasi" (pemeriksaan, hasil, dan lokasi bukti: commit, tes, atau tautan).
- Hal yang belum dicek tetap `[ ]`, dengan catatan singkat.

## Aturan validasi (`pnpm roadmap:check`)

- `id` unik, dan setiap `depends_on` ada di roadmap.
- `status` dan `deployment` harus memakai nilai baku di atas.
- `Done`: semua item **Kriteria selesai** tercentang, dan `commits` tidak kosong.
- `Live`: `deploy_ref` harus diisi.
- `Blocked`: `blocked_reason` harus diisi.

## Keputusan terbuka

Gunakan tabel dengan kolom ID, keputusan, dan status. Baris dengan ID `D-001` dan status `Terbuka` akan muncul di tabel aktif. Tautkan [keputusan](../decisions/README.md) setelah disetujui.
