import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";
import { toast } from "sonner";
import "@/client/features/landing/landing.css";
import { useAuth, useLogout } from "@/client/features/auth/hooks/useAuth";
import { BrandLogo } from "@/client/components/brand-logo";
import { MorphCopyButton } from "@/client/components/motion/micro-primitives";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/client/components/ui/accordion";
import { SignInDialog } from "@/client/features/landing/components/sign-in-dialog";
import { LandingNavbar } from "@/client/features/landing/components/landing-navbar";
import { LuminousHero } from "@/client/features/landing/components/luminous-hero";
import { LiveStudioShowcase } from "@/client/features/landing/components/live-studio-showcase";
import { AnalyticsBento } from "@/client/features/landing/components/analytics-bento";
import { InteractiveEventPass } from "@/client/features/landing/components/interactive-event-pass";
import { PRIMARY_VIOLET_ACCENT } from "@/client/features/landing/components/theme-orb-dock";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

const SETUP_CMD = "pnpm exec wrangler login && pnpm run setup";

const STARTER_BLUEPRINTS = [
  {
    id: "event_registration",
    badge: "Popular",
    badgeTone: "lime" as const,
    title: "Event registration",
    description:
      "Conversational RSVP with verified Google sign-in, session choices, and one seat per account.",
    cta: "Use Event registration",
  },
  {
    id: "customer_feedback",
    badge: "Charts ready",
    badgeTone: "accent" as const,
    title: "Product feedback",
    description:
      "Linear 1 to 5 rating scale, usage dropdown, and open comments wired straight to live charts.",
    cta: "Use Product feedback",
  },
  {
    id: "blank",
    badge: "Flexible",
    badgeTone: "neutral" as const,
    title: "Blank canvas",
    description:
      "Start clean with eight question types, drag-and-drop ordering, custom themes, and iframe embeds.",
    cta: "Start from blank",
  },
] as const;

const DEPLOY_STEPS = [
  {
    num: "1",
    title: "Create your private database",
    detail:
      "Provisions Cloudflare D1 storage and links it straight into your project config.",
  },
  {
    num: "2",
    title: "Apply schema and entry safeguards",
    detail:
      "Creates tables for forms, questions, responses, and unique one-entry-per-account rules.",
  },
  {
    num: "3",
    title: "Publish your live workspace",
    detail:
      "Saves your admin emails securely and deploys the builder, API, and public form links together.",
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "How is EdgeForm different from Google Forms and Typeform?",
    a: "EdgeForm gives you both styles in one builder: a classic single page or one question at a time. You control the colors, fonts, logo, and cover, and responses live in your own Cloudflare database with no response cap set by EdgeForm. EdgeForm is an independent project and is not affiliated with Google or Typeform.",
  },
  {
    q: "How does one response per Google account work?",
    a: "When you turn on Google sign-in for a form, respondents confirm their account before submitting. EdgeForm verifies their email on the server and enforces a unique database rule per form, so refreshing or double-submitting never creates duplicate rows.",
  },
  {
    q: "Can people who fill out my form open the admin dashboard?",
    a: "No. Only email addresses listed in your admin allowlist can create forms, change settings, or view responses. Everyone else who signs in with Google can only complete published forms.",
  },
  {
    q: "Do I need a paid server or separate backend to host EdgeForm?",
    a: "No. The form builder, public form links, API, and database deploy together inside your own Cloudflare account and fit comfortably within Cloudflare's free tier.",
  },
  {
    q: "What happens to existing responses if I edit or remove a question?",
    a: "Your historical data stays intact. When a form already has responses, removed questions are archived rather than erased so past answers and spreadsheet exports remain complete.",
  },
  {
    q: "Can I embed a form directly on my website?",
    a: "Yes. Every published form provides a direct share link plus a copy-and-paste responsive iframe snippet in the Share dialog, preserving your chosen palette, fonts, logo, and cover image.",
  },
];

function LandingPage() {
  const { data: auth } = useAuth();
  const logout = useLogout();
  const [signInOpen, setSignInOpen] = React.useState(false);
  const accent = PRIMARY_VIOLET_ACCENT;

  const user = auth?.user ?? null;
  const isAdmin = user?.role === "admin";

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="ef-landing flex min-h-screen flex-col overflow-x-clip"
      >
        {/* 1. Airy Frosted Daylight Header */}
        <LandingNavbar
          isAdmin={isAdmin}
          onSignIn={() => setSignInOpen(true)}
        />

        <main id="main" className="flex-1">
          {/* Quiet respondent allowlist notice (only when signed in as non-admin) */}
          {user && !isAdmin && (
            <div className="mt-16 border-b border-[var(--ef-border)] bg-[var(--ef-tray)] px-4 py-2.5 text-center text-[12.5px] text-[var(--ef-muted)]">
              <span>
                Signed in as{" "}
                <strong className="font-semibold text-[var(--ef-ink)]">
                  {user.email}
                </strong>
                . Ask your workspace owner to add your email to the admin list
                to create or manage forms.
              </span>{" "}
              <button
                type="button"
                onClick={() => logout.mutate()}
                className="ml-2 font-semibold text-[var(--ef-accent)] underline underline-offset-2"
              >
                Sign out
              </button>
            </div>
          )}

          {/* 2. Luminous Daylight Hero + Immediate 4-Card Living Widget Strip */}
          <LuminousHero
            isAdmin={isAdmin}
            onSignIn={() => setSignInOpen(true)}
            accent={accent}
          />

          {/* 3. Live Dual-Pane Studio & Mobile Preview Playground */}
          <LiveStudioShowcase accent={accent} />

          {/* 4. Juicy Form Funnel, Activity Heatmap & Live Verified Submission Log */}
          <AnalyticsBento accent={accent} />

          {/* 5. Tactile Event Pass + Starter Blueprints (Quiet Soft-Tinted Gallery Band) */}
          <section
            id="templates"
            aria-labelledby="templates-heading"
            className="ef-gallery-band scroll-mt-20 py-20 lg:py-24"
          >
            <div className="mx-auto max-w-[1220px] px-4 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-[680px] text-center">
                <h2
                  id="templates-heading"
                  className="text-[32px] leading-[1.1] font-medium tracking-[-0.028em] text-[var(--ef-ink)] sm:text-[42px]"
                >
                  Start from a working blueprint, then style every pixel
                </h2>
                <p className="mx-auto mt-4 max-w-[54ch] text-[15px] leading-[1.6] text-[var(--ef-muted)]">
                  Switch surface styles below, type your name to preview a live
                  RSVP pass, or flip it for a shareable QR code.
                </p>
              </div>

              <div className="mt-10 lg:mt-12">
                <InteractiveEventPass accent={accent} />
              </div>

              {/* Clean 3-Column Crisp White Blueprint Strip on Tinted Band */}
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
                {STARTER_BLUEPRINTS.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="ef-white-island flex flex-col justify-between p-5"
                  >
                    <div>
                      <span
                        className={
                          tpl.badgeTone === "lime"
                            ? "ef-pill-lime inline-flex rounded-md px-2 py-0.5 text-[11.5px] font-semibold"
                            : tpl.badgeTone === "accent"
                              ? "inline-flex rounded-md bg-[var(--ef-accent-soft)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--ef-accent-ink)]"
                              : "inline-flex rounded-md bg-[var(--ef-tray)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--ef-muted)]"
                        }
                      >
                        {tpl.badge}
                      </span>
                      <h3 className="mt-3 text-[17px] font-semibold tracking-[-0.015em] text-[var(--ef-ink)]">
                        {tpl.title}
                      </h3>
                      <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--ef-muted)]">
                        {tpl.description}
                      </p>
                    </div>

                    <div className="mt-5">
                      {isAdmin ? (
                        <Link
                          to="/dashboard"
                          className="inline-flex min-h-[36px] items-center text-[13.5px] font-semibold text-[var(--ef-accent-ink)] underline-offset-4 hover-fine:underline"
                        >
                          {tpl.cta}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSignInOpen(true)}
                          className="inline-flex min-h-[36px] items-center text-[13.5px] font-semibold text-[var(--ef-accent-ink)] underline-offset-4 hover-fine:underline"
                        >
                          {tpl.cta}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 6. Self-Host in Two Minutes (Pure Clean Canvas) */}
          <section
            id="self-host"
            aria-labelledby="self-host-heading"
            className="scroll-mt-20 py-20 lg:py-24"
          >
            <div className="mx-auto max-w-[1220px] px-4 sm:px-6 lg:px-8">
              <div className="ef-specimen-frame p-5 sm:p-8 lg:p-10">
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
                  <div className="flex flex-col justify-between space-y-5 lg:col-span-5">
                    <div className="space-y-4">
                      <span className="ef-pill-lime inline-flex rounded-md px-2.5 py-0.5 text-[12px] font-semibold">
                        MIT open-source
                      </span>
                      <h2
                        id="self-host-heading"
                        className="text-[30px] leading-[1.1] font-medium tracking-[-0.028em] text-[var(--ef-ink)] sm:text-[40px]"
                      >
                        Host it yourself in two minutes
                      </h2>
                      <p className="max-w-[44ch] text-[15px] leading-[1.65] text-[var(--ef-muted)]">
                        EdgeForm deploys cleanly onto your own Cloudflare free
                        tier with zero response caps, zero monthly seats, and
                        full ownership of every answer in D1.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      {isAdmin ? (
                        <Link
                          to="/dashboard"
                          className="ef-glossy-btn inline-flex h-11 rounded-xl px-5 text-[14px]"
                        >
                          Open dashboard
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSignInOpen(true)}
                          className="ef-glossy-btn inline-flex h-11 rounded-xl px-5 text-[14px]"
                        >
                          Start building free
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right 7 Cols: Command Tray + Sequential Steps */}
                  <div className="ef-soft-tray space-y-5 p-4 sm:p-6 lg:col-span-7">
                    <div className="ef-white-island flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                      <code className="ef-mono break-all text-[12.5px] text-[var(--ef-ink)] sm:text-[13px]">
                        <span className="mr-2 select-none text-[var(--ef-accent-ink)]">
                          $
                        </span>
                        {SETUP_CMD}
                      </code>
                      <MorphCopyButton
                        text={SETUP_CMD}
                        label="Copy command"
                        copiedLabel="Copied"
                        onCopied={() => toast.success("Setup command copied")}
                      />
                    </div>

                    <ol className="space-y-2.5">
                      {DEPLOY_STEPS.map((step) => (
                        <li
                          key={step.num}
                          className="ef-white-island grid grid-cols-[28px_1fr] items-start gap-3.5 p-3.5"
                        >
                          <span
                            className="grid size-7 place-items-center rounded-lg text-[12.5px] font-semibold text-white tabular-nums"
                            style={{ backgroundColor: accent.hex }}
                          >
                            {step.num}
                          </span>
                          <div>
                            <p className="text-[14px] font-semibold text-[var(--ef-ink)]">
                              {step.title}
                            </p>
                            <p className="mt-0.5 text-[13.5px] leading-relaxed text-[var(--ef-muted)]">
                              {step.detail}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 7. Dedicated Questions Section (Uniform Vertical Rhythm) */}
          <section
            id="faq"
            aria-labelledby="faq-heading"
            className="scroll-mt-20 border-t border-[var(--ef-border)] py-20 lg:py-24"
          >
            <div className="mx-auto max-w-[1220px] px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
                <div className="space-y-3 lg:col-span-4">
                  <h2
                    id="faq-heading"
                    className="text-[30px] leading-[1.1] font-medium tracking-[-0.028em] text-[var(--ef-ink)] sm:text-[38px]"
                  >
                    Questions
                  </h2>
                  <p className="max-w-[34ch] text-[14.5px] leading-relaxed text-[var(--ef-muted)]">
                    Plain answers on duplicate protection, admin privacy,
                    embedding, and hosting EdgeForm yourself.
                  </p>
                </div>

                <div className="lg:col-span-8">
                  <Accordion defaultValue={[0]}>
                    {FAQ_ITEMS.map((item, idx) => (
                      <AccordionItem key={item.q} value={idx}>
                        <AccordionTrigger>{item.q}</AccordionTrigger>
                        <AccordionContent>{item.a}</AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* 7. Crisp Airy Footer */}
        <footer className="border-t border-[var(--ef-border)] bg-[var(--ef-canvas)]">
          <div className="mx-auto max-w-[1220px] px-4 py-10 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
              <div className="max-w-xs">
                <a href="#top" className="inline-flex items-center">
                  <BrandLogo />
                </a>
                <p className="mt-3 text-[14px] leading-relaxed text-[var(--ef-muted)]">
                  The next step after Google Forms and Typeform, open source
                  and hosted on your own Cloudflare account.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-10 text-[14px] sm:grid-cols-3">
                <div>
                  <div className="font-semibold text-[var(--ef-ink)]">
                    Product
                  </div>
                  <ul className="mt-3 space-y-2 text-[var(--ef-muted)]">
                    <li>
                      <a
                        href="#playground"
                        className="transition-colors hover-fine:text-[var(--ef-ink)]"
                      >
                        Live studio
                      </a>
                    </li>
                    <li>
                      <a
                        href="#analytics"
                        className="transition-colors hover-fine:text-[var(--ef-ink)]"
                      >
                        Analytics
                      </a>
                    </li>
                    <li>
                      <a
                        href="#fairness"
                        className="transition-colors hover-fine:text-[var(--ef-ink)]"
                      >
                        Fair entries
                      </a>
                    </li>
                    <li>
                      <a
                        href="#templates"
                        className="transition-colors hover-fine:text-[var(--ef-ink)]"
                      >
                        Templates
                      </a>
                    </li>
                  </ul>
                </div>

                <div>
                  <div className="font-semibold text-[var(--ef-ink)]">
                    Capabilities
                  </div>
                  <ul className="mt-3 space-y-2 text-[var(--ef-muted)]">
                    <li>Conversational &amp; classic</li>
                    <li>Custom form themes</li>
                    <li>Response charts</li>
                    <li>Safe CSV &amp; JSON export</li>
                  </ul>
                </div>

                <div>
                  <div className="font-semibold text-[var(--ef-ink)]">
                    Workspace
                  </div>
                  <ul className="mt-3 space-y-2 text-[var(--ef-muted)]">
                    <li>
                      {isAdmin ? (
                        <Link
                          to="/dashboard"
                          className="transition-colors hover-fine:text-[var(--ef-ink)]"
                        >
                          Dashboard
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSignInOpen(true)}
                          className="transition-colors hover-fine:text-[var(--ef-ink)]"
                        >
                          Sign in
                        </button>
                      )}
                    </li>
                    <li>
                      <a
                        href="#self-host"
                        className="transition-colors hover-fine:text-[var(--ef-ink)]"
                      >
                        Self-host setup
                      </a>
                    </li>
                    <li>
                      <a
                        href="#faq"
                        className="transition-colors hover-fine:text-[var(--ef-ink)]"
                      >
                        Questions
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-col justify-between gap-2 border-t border-[var(--ef-border)] pt-6 text-[12.5px] text-[var(--ef-muted)] sm:flex-row sm:items-center">
              <p>EdgeForm is open-source under the MIT License. Not affiliated with Google or Typeform.</p>
              <p>Your forms, your responses, your Cloudflare account.</p>
            </div>
          </div>
        </footer>

        <SignInDialog
          open={signInOpen}
          onOpenChange={setSignInOpen}
          auth={auth}
        />
      </div>
    </MotionConfig>
  );
}
