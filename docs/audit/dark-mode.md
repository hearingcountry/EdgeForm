# Audit mode gelap — inventaris kode

Status: **belum ada temuan terverifikasi di browser**. Browser preview tidak bisa dijalankan di host ini (library sistem hilang: libatk, libgbm, libXfixes, dll.). Inventaris ini hanya inspeksi kode dan tidak menyimpulkan kontras atau tampilan.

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

- Dashboard setelah login, builder, halaman respons, form publik: pada 390, 768, 1440 px, terang dan gelap.
- Kontras, fokus keyboard, status simpan dan pesan error secara visual.
