# Keputusan EdgeForm

## Keputusan yang sudah diambil (jangan diulang)

- **Positioning (2026-12-22):** EdgeForm adalah pengembangan dari Google Forms dan Typeform, bukan tiruan 1:1. Jangan jadikan "Google" sebagai identitas merek; sebut Google hanya saat menjelaskan sign-in.
- **Warna primary terkunci ke Electric Violet (`#7c3aed` light / `#8b5cf6` fill & `#c4b5fd` ink di dark mode)** di seluruh aplikasi (logo, landing page, sidebar, dashboard, responses) — jangan pasang floating color switcher lagi dan jangan injeksi token warna light-only lewat inline `style={...}` karena menimpa `.dark`.
- **Satu Cloudflare Worker + satu D1 (`DB`)** dengan backend modular monolith bergaya NestJS (`src/server/modules/*`) dan Workers Static Assets (`run_worker_first: ["/api/*"]`).
- **Akses admin pakai allowlist `ADMIN_EMAILS`**; semua akun Google di luar allowlist otomatis mendapat role `respondent` (hanya bisa mengisi form terbit).
- **1 Google Account = 1 Submission** ditegakkan di level database lewat `UNIQUE(form_id, dedupe_key)` dengan pengecekan rekursif `isUniqueConstraintError` (`.cause`) agar kebal race condition.
- **Versi `@cloudflare/vite-plugin` dipin ke `^1.72.2`** dengan `compatibility_date: "2026-12-15"` di `wrangler.jsonc`.
- **Rahasia lokal (`.dev.vars`) tidak pernah di-commit** ke Git; `.gitignore` juga mengecualikan `.wrangler/`, `.tanstack/`, `dist/`, dan `src/client/routeTree.gen.ts`.
- **Standar UI & Motion:** hindari `transition-all`, `scale-0`, `ease-in`, ALL-CAPS eyebrow, dan middle-dot spam; selalu bungkus atau pisahkan `display` pada custom button CSS agar utilitas Tailwind (`hidden`, `lg:hidden`) tidak tertimpa.
- **Push dan deploy ke produksi** hanya dilakukan setelah pemilik repo meminta secara eksplisit.
- **Struktur bersama 5 paket fitur (2026-12-22):** kontrak dikunci lebih dulu di `src/shared/schemas/` (`form.schema.ts`, `logic-engine.ts`, `automation.schema.ts`, `ai.schema.ts`, `funnel.schema.ts`) sebelum implementasi paralel. Modul server baru harus mengikuti pola `controller/service/repository/module` dan mendaftarkan modulnya di `src/server/app.module.ts`. API client per domain terpisah di `src/client/lib/api-<domain>.ts` — jangan pernah edit `src/client/lib/api.ts`.
- **Event bus `src/server/common/events/automation-bus.ts`** untuk decoupling antar modul. Modul **dilarang** mengimpor `cloudflare:workers` — binding dikirim lewat `AutomationDispatchContext` dari controller. Modul yang butuh `cloudflare:workers` hanya bisa jalan di runtime Workers.
- **Migrasi DB tidak boleh dibuat tanpa persetujuan**: pakai kolom JSON yang sudah ada (`forms.webhook_json` / `email_json` / `ai_json`, `fields.logic_json` / `pipe_from`).
- **Tes integrasi API** dapat dijalankan tersendiri via `pnpm exec vitest run --config vitest.integration.config.ts` (Node + shim D1 `node:sqlite`).

Catat keputusan baru dalam berkas `DEC-NNN-judul.md` dan tautkan dari paket terkait.
