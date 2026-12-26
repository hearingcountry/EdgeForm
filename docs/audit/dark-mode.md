# Audit mode gelap — inventaris kode

Status: **audit browser sudah dijalankan** (browser preview, server dev lokal dengan data uji, provider AI tiruan). Bagian "Temuan browser" di bawah adalah hasil terverifikasi. Inventaris kode di bawahnya tetap hanya inspeksi kode.

## Temuan browser

Metode: kontras dihitung dari warna terhitung (termasuk opasitas leluhur dan warna dari canvas), tidak dari tangkapan layar. Overflow diukur dari geometri elemen. Pemeriksaan visual oleh mata belum dilakukan, karena alat ini tidak mengembalikan gambar yang bisa diperiksa. Lebar 390, 768 dan 1440 px; mode terang dan gelap. Kriteria kontras: 4,5:1 untuk teks normal, 3:1 untuk teks besar.

| ID | Tipe | Tingkat | Rute | Lebar | Temuan | Status |
|---|---|---|---|---|---|---|
| D-1 | A | 2 | `/builder/:id`, panel pertanyaan | 390, 768, 1440 (gelap) | Baris "Question 1 · Short Text · Required" memakai `opacity-65` di atas kartu kertas berwarna form. "Required" memakai `text-destructive` token gelap, kontras 2,5–3,0:1. | Diperbaiki: `src/client/features/builder/components/builder-canvas.tsx` (`opacity-80`, "Required" `text-red-700`). Terverifikasi ulang. |
| D-2 | U/V | 3 | `/builder/:id` | 390 | Header melampaui lebar layar (elemen 463 px di layar 390 px, `overflow:hidden`). Dropdown status bertumpuk dengan judul; Share dan teks Save terpotong. | Diperbaiki: `src/client/routes/builder.$formId.tsx` (header `flex-wrap`, `min-h-14`, `py-2`), `src/client/features/ai/components/ai-generate-form-dialog.tsx` (label "Buat dengan AI" tersembunyi di bawah `sm`, `aria-label` dipertahankan). Terverifikasi di 390/768/1440. |
| D-3 | U | 2 | `/builder/:id` | 390 | Badge status simpan ("Saved", "Unsaved") memakai `hidden md:inline-flex`, sehingga status tidak terlihat di ponsel. | Diperbaiki: `builder.$formId.tsx` (badge `text-[10px]`). Terverifikasi di 390. |
| D-4 | V/A | 2 | Dashboard, daftar form (lencana huruf) | 1440 | Lencana huruf dengan teks putih di atas `#0ea5e9`, `#10b981`, `#f97316` kontrasnya 2,5–2,8:1 (11 px semibold). | Diperbaiki: `src/client/components/app-shell.tsx` (`FORM_BADGE_TONES`, diganti ke `#0369a1`, `#047857`, `#c2410c`, 5,2–5,9:1). `#0369a1` terukur 5,9:1 di browser. |
| D-5 | A | 2 | `/f/:slug` (pertanyaan dan mulai) | 390, 768, 1440; terang dan gelap | Penanda "Wajib" 1,97–3,18:1; kbd "Enter" 1,6–2,5:1 (kbd memakai token app di atas kertas form); teks kaki "Powered by" dan petunjuk pintasan 3,7:1 (opasitas 50%). | Diperbaiki: `src/client/features/player/components/form-player.tsx` (opasitas 60→80 dan 50→75, "Wajib" `text-red-700`, kbd `bg-transparent text-current`). Terverifikasi ulang di kedua mode dan ketiga lebar: 0 pelanggaran pada layar pertanyaan. |
| D-6 | A | 2 | Semua tombol primer, mode gelap | 1440, 768, 390 | Tombol primer (`--primary: oklch(0.65 0.21 293)` di `.dark`) dengan teks `--primary-foreground` putih: 3,43:1 pada 12–14 px. Contoh: "Impor sebagai draft", "Add", "Simpan pengaturan AI", "Create form". | **Belum diperbaiki.** Perbaikan menyentuh token Electric Violet di `src/client/index.css`, yang harus diputuskan pemilik. Mode terang lolos (tidak ada pelanggaran primer). |
| D-7 | F | 2 | `/builder/:id`, outline alur | 1440 | Outline menampilkan id field mentah untuk pipa jawaban, contoh "Will you attend, {f66ae10c-…}?" (templat Event RSVP). | **Belum diperbaiki.** Perlu perubahan label, bukan gaya; di luar cakupan. |
| D-8 | A | 1 | Dashboard, lencana hitungan tab | 390, 768, 1440; gelap dan terang | Angka tab 10 px kontrasnya 4,2:1. | Tidak diperbaiki (di bawah ambang 2). |
| D-9 | A | 1 | Pesan "Pengiriman masih gagal" dan teks error webhook | 390, 1440; gelap | 4,35:1 pada 13 px. | Tidak diperbaiki (di bawah ambang 2). |
| D-10 | C | 1 | Responses, Builder | 1440 | Sebagian teks analitik dan builder berbahasa Inggris ("Submissions — Last 14 Days", "Breakdowns cover all…", "Question 1 · Short Text") di antara UI berbahasa Indonesia. | Tidak diperbaiki (perubahan teks di luar cakupan). |

Yang sudah lolos pemeriksaan kontras dan overflow: dashboard setelah login (terang dan gelap, 390/768/1440), builder (terang dan gelap, 390/768/1440, kecuali D-6), halaman respons (terang dan gelap, 390/768/1440), form publik layar pertanyaan dan mulai (terang dan gelap, 390/768/1440, setelah D-5), dialog impor di 390 px terang (tidak ada overflow). Tombol "Save" yang nonaktif dikecualikan karena status nonaktif.

Belum diperiksa: fokus keyboard, pembacaan layar, dialog impor di mode gelap dan 768/1440 px, bentuk visual (hanya diukur, tidak dilihat).

## Warna hard-coded di `src/client` (di luar `index.css`)

Perintah untuk membuat ulang: `grep -rnE '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|\b(white|black)\b' src/client --include=*.tsx --include=*.ts --include=*.css | grep -v src/client/index.css`

| Berkas | Jumlah hit |
|---|---|
| `features/landing/landing.css` | 96 |
| `features/landing/components/interactive-event-pass.tsx` | 24 |
| `lib/theme.ts` | 23 |
| `features/landing/components/live-studio-showcase.tsx` | 23 |
| `routes/dashboard.tsx` | 22 |
| `features/landing/components/analytics-bento.tsx` | 18 |
| `features/landing/components/luminous-hero.tsx` | 17 |
| `features/forms/components/workspace-activity-panel.tsx` | 14 |
| `components/app-shell.tsx` | 9 |
| `routes/index.tsx` | 4 |
| `features/landing/components/theme-orb-dock.tsx` | 4 |
| `features/auth/components/google-sign-in-button.tsx` | 4 |
| `features/player/components/field-renderer.tsx` | 2 |
| `components/brand-logo.tsx` | 2 |
| `routes/forms.$formId.responses.tsx` | 1 |
| `features/landing/components/landing-navbar.tsx` | 1 |
| `features/builder/components/builder-inspector.tsx` | 1 |
| `components/ui/sheet.tsx`, `dialog.tsx`, `card.tsx`, `alert-dialog.tsx` | 1 each |

Catatan: `routes/dashboard.tsx`, `components/app-shell.tsx` dan `forms/components/workspace-activity-panel.tsx` masuk jalur utama pasca-login dan perlu diuji di browser. Warna brand `#7c3aed` dan `#6d28d9` adalah bagian Electric Violet dan tidak otomatis dianggap salah.

## Belum diuji

- Fokus keyboard, pesan error secara visual, dan pembacaan layar.
- Dialog impor di mode gelap dan di lebar 768 atau 1440 px (diukur hanya di terang, 390 px).
