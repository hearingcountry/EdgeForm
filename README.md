# EdgeForm

[Roadmap](ROADMAP.md) · [Progress](PROGRESS.md) · [Panduan pnpm roadmap](docs/roadmap/README.md) · [Audit produk dan teknis](docs/audit/README.md)

> **The next step after Google Forms and Typeform: quick to build, enjoyable to answer, and fully yours.**

EdgeForm is an independent, open-source form builder that runs on a single Cloudflare Worker + D1. It combines a fluid conversational form experience with database-enforced **1 Google Account = 1 Submission**, custom form theming, built-in response analytics, and clean CSV/JSON exports — deployed to Cloudflare under the limits of your plan.

---

## Highlights

- **Single Cloudflare Worker Architecture** — Hono API (`/api/*`) and React 19 SPA served together via Workers Static Assets (`@cloudflare/vite-plugin`) on one domain, eliminating CORS friction and supporting secure `HttpOnly` session cookies.
- **Modular Monolith Backend (NestJS-Inspired)** — Clean domain modules (`auth`, `forms`, `submissions`, `player`, `health`, `logic`, `funnel`, `automation`, `uploads`, `ai`) separated into `*.module.ts`, `*.controller.ts`, `*.service.ts`, and `*.repository.ts`, backed by reusable Guards (`AuthGuard`, `AdminGuard`, `RateLimitGuard`), Zod validation pipes, and a global exception filter.
- **Allowlisted Admin + Verified 1:1 Fairness** — Google OAuth 2.0 (PKCE via Arctic) runs natively at the edge. Self-host access is gated by `ADMIN_EMAILS`, with separate creator invitations available in the hosted pilot, while published forms with Google Login enforce `1 Google Account = 1 Submission` via a race-safe D1 constraint (`UNIQUE(form_id, dedupe_key)`).
- **Smart Forms (beyond Google Forms)** — Per-question conditional logic (show / hide / require based on another answer), answer piping (`{fieldId}` placeholders inside labels), and hidden fields fed by URL parameters (`?email=…`).
- **12 Field Types** — Short Text, Long Text, Single Choice, Checkboxes, Dropdown, Linear Rating, Date, Number, **NPS Score**, **Ranking**, **Matrix**, and **File Upload** — with drag-and-drop ordering, 30-step undo/redo history, custom color/font/radius themes with auto contrast, Desktop/Mobile live preview, and copy-paste iframe embed snippets.
- **Dual-Mode Respondent Player** — Switch any form between **Conversational Mode** (one question per screen with `Enter`, `A–Z`, and `1–9` keyboard shortcuts + `sessionStorage` draft auto-save) and **Classic Mode** (single vertical page).
- **Real Conversion Funnel** — Estimates where visitors leave using session events, excluding returning submitters from final abandonment, with per-step drop-off bars and stage conversion rates.
- **Automation (webhook + email)** — Outbound webhooks with HMAC-SHA256 signatures, retries, and a delivery log, plus email notifications for every new response.
- **AI Assistance** — Draft a whole form from a plain-language brief, and turn raw responses into themes, insights, and recommendations (Workers AI or any OpenAI-compatible endpoint).
- **Analytics & Safe Exports** — Built-in 14-day response velocity, choice distribution charts, rating averages, NPS score, paginated response inspector, and RFC-4180 CSV (with spreadsheet formula-injection sanitization) + JSON downloads.
- **Luminous Tactile UI (Light & Dark Mode)** — Built with Base UI v1, Tailwind CSS v4, Geist typography, Electric Violet (`#7c3aed`) primary identity, nested soft-tray surfaces, and GPU-composited Motion micro-interactions.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime & Hosting** | Cloudflare Workers + Workers Static Assets (`@cloudflare/vite-plugin`) |
| **Database & ORM** | Cloudflare D1 (SQLite) + Drizzle ORM + `drizzle-kit` |
| **Backend API** | Hono v5 (modular monolith) + Arctic (Google OAuth 2.0 PKCE) + Zod v4 |
| **Frontend** | React 19 + TypeScript + Vite 8 + Tailwind CSS v4 |
| **Routing & State** | TanStack Router (file-based) + TanStack Query v5 + TanStack Table v8 + Zustand v5 |
| **UI & Motion** | Base UI v1 (`@base-ui/react`) + Hugeicons + Motion v15 + Sonner |
| **Testing** | Vitest v5 |

---

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Public landing page — luminous hero, live widget strip, interactive split studio preview, funnel & submission log showcase, 4-world RSVP pass, self-host guide, and FAQ |
| `/dashboard` | Admin workspace — collapsible sidebar, live form switcher, KPI strip, Cards/Table forms explorer, 28-day workspace pulse heatmap, and quick template launcher |
| `/builder/:formId` | Interactive Form Studio — question editor, drag-and-drop reorder, undo/redo, theme customizer, conditional-logic & hidden-field rules, automation (webhook/email) and AI settings, Desktop/Mobile preview, and Share/Embed dialog |
| `/forms/:formId/responses` | Response Analytics & Inspector — 14-day velocity, field charts, conversion funnel with per-question drop-off, AI summary, automation delivery log, paginated submissions table, and CSV/JSON export |
| `/f/:slug` | Public respondent player — Conversational or Classic layout with custom branding and optional Google 1:1 verification |
| `/api/*` | REST API served by the same Worker (`/api/health`, `/api/auth/*`, `/api/forms/*`, `/api/f/*`, `/api/logic/*`, `/api/funnel/*`, `/api/automation/*`, `/api/uploads/*`, `/api/ai/*`) |

---

## Project Structure

```text
EdgeForm/
├── drizzle/                      # Generated Cloudflare D1 SQL migrations
├── public/assets/                # Static media assets served by Workers Assets
├── scripts/setup.ts              # Interactive one-command Cloudflare deployment CLI
├── src/
│   ├── shared/                   # Shared TypeScript types, Zod schemas & pure utils
│   ├── server/
│   │   ├── common/               # Guards, pipes, exception filter, event bus & HTTP helpers
│   │   ├── database/             # Drizzle D1 schema & client factory
│   │   └── modules/              # Modular monolith (auth, forms, submissions, player, health, logic, funnel, automation, uploads, ai)
│   └── client/
│       ├── components/           # AppShell, BrandLogo, Base UI primitives & motion helpers
│       ├── features/             # Domain features (auth, landing, forms, builder, responses, player, logic, funnel, automation, ai)
│       └── routes/               # TanStack Router file-based routes
├── tests/                        # Vitest unit tests + integration suite (tests/integration)
├── wrangler.jsonc                # Cloudflare Workers & D1 configuration
└── PROGRESS.md                   # Session-to-session engineering handoff ledger
```

---

## Local Development

1. **Install dependencies**

   ```bash
   pnpm install --frozen-lockfile
   ```

2. **Configure local environment variables**

   ```bash
   cp local.env.example .dev.vars
   pnpm cf-typegen
   ```

   Fill in `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADMIN_EMAILS`, and `APP_SECRET` in `.dev.vars` (never commit `.dev.vars`). For instant local testing without Google OAuth, keep `ENVIRONMENT=development` and `DEV_AUTH_BYPASS=true`.

   Optional extras (all degrade gracefully when unset):

   | Variable | Purpose |
   | :--- | :--- |
   | `RESEND_API_KEY` | Enables outbound email notifications |
   | `OPENAI_API_KEY` | Enables AI features via any OpenAI-compatible endpoint (`OPENAI_BASE_URL` overrides the host) |
   | `AI` binding | Workers AI binding in `wrangler.jsonc` — preferred AI provider, no API key needed |

3. **Apply local D1 migrations**

   ```bash
   pnpm run db:migrate:local
   ```

4. **Start the dev server**

   ```bash
   pnpm run dev
   ```

   Open the local URL printed by Vite (default `http://localhost:5173`).

### File upload storage

To store uploads in R2, create a private bucket and add an `UPLOADS` binding to `wrangler.jsonc`. Use the bucket name from your account when deploying. Local development uses an emulated bucket by default. [Cloudflare R2 setup](https://developers.cloudflare.com/r2/get-started/workers-api/)

```jsonc
"r2_buckets": [
  { "binding": "UPLOADS", "bucket_name": "edgeform-uploads" }
]
```

With the binding present, new files go to R2 and D1 stores the upload metadata. Existing inline uploads remain downloadable. Without the binding, inline uploads are limited to 1.49 MB per file to fit within the D1 row limit after base64 encoding. [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/)

---

## Deploy to Cloudflare

**Preview template** · [Start the Cloudflare setup wizard](https://deploy.workers.cloudflare.com/?url=https://github.com/hearingcountry/EdgeForm). A fresh account deployment has not yet been verified. This creates resources in your Cloudflare account.

1. Connect your Git provider. Keep the D1 binding named **DB** and choose an empty database. Use the repository root and pnpm.
2. Set the build command to **pnpm run build** and the deploy command to **pnpm run deploy:template**. The template command applies remote migrations by binding before deploying the build. Use a dedicated database and review migrations before enabling automatic deployments.
3. Supply ADMIN_EMAILS as a comma-separated Worker variable. Provide GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and a unique APP_SECRET as secrets. Generate the latter with `openssl rand -hex 32` and keep it unchanged across upgrades. Keep ENVIRONMENT set to production. Never copy local.env.example into a deployment.
4. Register the exact URL ending in /api/auth/google/callback in Google Cloud Console. Check /api/health, sign in, publish a test form, submit from another session and check Responses. R2, email and AI are optional.
5. For upgrades, record the current Worker version and a D1 restore point first. Reuse the same DB and secrets. Rollback of a Worker does not undo migrations.

### Invite-only hosted pilot

Set EDGEFORM_MODE to hosted on a **separate installation** and supply CREATOR_EMAILS as a private comma-separated list. Leave it unset for self-host. Only ADMIN_EMAILS grants operator integrations. Hosted invitations allow managing the creator's own forms, responses and private attachments. Removing an address revokes the corresponding access on subsequent API requests. A signed-in respondent has no creator access by default.

See [pilot operations](docs/hosted-pilot.md) for limits, support and offboarding. This release does not open public registration.

## One-Command Cloudflare Deployment

```bash
pnpm exec wrangler login
pnpm run setup
```

`pnpm run setup` provisions your Cloudflare D1 database, writes `database_id` and `ADMIN_EMAILS` into `wrangler.jsonc`, applies remote SQL migrations, builds the Worker and deploys it together with new secrets while retaining an existing APP_SECRET.

In **Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client IDs**, register your Authorized Redirect URI:

```text
https://<your-worker-domain>/api/auth/google/callback
```

---

## Scripts

| Command | Description |
| :--- | :--- |
| `pnpm run dev` | Run Vite + Cloudflare Workers local runtime with D1 emulation |
| `pnpm run build` | Production build (Worker bundle + React SPA static assets) |
| `pnpm run deploy` | Build and deploy to Cloudflare Workers via Wrangler |
| `pnpm run setup` | Interactive guided provisioning & deployment to Cloudflare |
| `pnpm run typecheck` | Type-check client, shared, server, and scripts (`tsc -b --noEmit`) |
| `pnpm run test` | Run Vitest unit test suite |
| `pnpm exec vitest run --config vitest.integration.config.ts` | Run the API integration suite (real Worker entrypoint against a local SQLite D1 shim) |
| `pnpm run db:generate` | Generate Drizzle SQL migrations from `src/server/database/schema.ts` |
| `pnpm run db:migrate:local` | Apply migrations to local D1 |
| `pnpm run db:migrate:remote` | Apply migrations to production D1 |
| `pnpm run cf-typegen` | Regenerate `worker-configuration.d.ts` from `wrangler.jsonc` |

---

## Development Workflow

- **Commit Convention:** [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `style:`, `refactor:`, `docs:`, `test:`, `chore:`).
- **Pre-commit Check:** Run `pnpm run typecheck && pnpm run test && pnpm run build` before committing.
- **Session Handoff:** Track active plans, open items, and architectural decisions in [`PROGRESS.md`](./PROGRESS.md).

---

## License

MIT — see [LICENSE](./LICENSE).
