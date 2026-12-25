import * as React from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  PlayCircleIcon,
  Shield01Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/client/lib/utils";
import {
  EASE_OUT_EXPO,
  RollingCounter,
  SPRING_SNAPPY,
} from "@/client/components/motion/micro-primitives";
import type { LandingAccentPreset } from "./theme-orb-dock";

const DOMAIN_PHRASES = [
  "event sign-ups",
  "product feedback",
  "community polls",
  "workshop RSVPs",
] as const;

const PULSE_DAYS = [
  { day: "Mon", count: 142, pct: 58 },
  { day: "Tue", count: 196, pct: 78 },
  { day: "Wed", count: 168, pct: 66 },
  { day: "Thu", count: 244, pct: 96 },
  { day: "Fri", count: 214, pct: 84 },
  { day: "Sat", count: 136, pct: 52 },
  { day: "Sun", count: 148, pct: 60 },
] as const;

interface LuminousHeroProps {
  isAdmin: boolean;
  onSignIn: () => void;
  accent: LandingAccentPreset;
}

export function LuminousHero({
  isAdmin,
  onSignIn,
  accent,
}: LuminousHeroProps) {
  const prefersReduced = useReducedMotion();
  const [phraseIdx, setPhraseIdx] = React.useState(0);
  const [activeDay, setActiveDay] = React.useState(3);
  const [rating, setRating] = React.useState(5);
  const [ratingCount, setRatingCount] = React.useState(86);
  const [ratingSum, setRatingSum] = React.useState(413);
  const [ratedNow, setRatedNow] = React.useState(false);
  const [blockedCount, setBlockedCount] = React.useState(1);
  const [justBlocked, setJustBlocked] = React.useState(false);

  React.useEffect(() => {
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % DOMAIN_PHRASES.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [prefersReduced]);

  const activeDayData = PULSE_DAYS[activeDay] ?? PULSE_DAYS[3]!;
  const ratingAverage = ratingSum / ratingCount;

  const handleRate = (val: number) => {
    setRating(val);
    setRatingCount((c) => c + 1);
    setRatingSum((s) => s + val);
    setRatedNow(true);
  };

  const handleSimulateDuplicate = () => {
    setBlockedCount((c) => c + 1);
    setJustBlocked(true);
    window.setTimeout(() => setJustBlocked(false), 1200);
  };

  return (
    <section className="relative overflow-hidden pt-28 pb-16 sm:pt-32 sm:pb-20">
      {/* Crisp daylight prismatic vertical light beams */}
      <div
        aria-hidden="true"
        className="ef-prismatic-beams pointer-events-none absolute inset-x-0 top-0 h-[520px]"
      />

      <div className="relative mx-auto max-w-[1220px] px-4 sm:px-6 lg:px-8">
        {/* Centered Luminous Headline Block */}
        <div className="mx-auto flex max-w-[820px] flex-col items-center text-center">
          <h1 className="text-[40px] leading-[1.08] font-medium tracking-[-0.032em] text-[var(--ef-ink)] sm:text-[58px] lg:text-[68px]">
            <span className="block">Forms people finish</span>
            <span className="mt-1 inline-flex flex-wrap items-baseline justify-center gap-x-3">
              <span>for</span>
              <button
                type="button"
                onClick={() =>
                  setPhraseIdx((prev) => (prev + 1) % DOMAIN_PHRASES.length)
                }
                title="Click to cycle form examples"
                className="ef-dotted-underline relative inline-flex cursor-pointer items-baseline text-[var(--ef-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ef-accent)]"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={DOMAIN_PHRASES[phraseIdx]}
                    initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, y: -10 }}
                    transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                    className="inline-block"
                  >
                    {DOMAIN_PHRASES[phraseIdx]}
                  </motion.span>
                </AnimatePresence>
              </button>
            </span>
          </h1>

          <p className="mt-6 max-w-[54ch] text-[16px] leading-[1.6] text-[var(--ef-muted)] sm:text-[17.5px]">
            Build a classic or conversational form. Sign in with an invitation,
            or run EdgeForm in your own Cloudflare account.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {isAdmin ? (
              <Link
                to="/dashboard"
                className="ef-glossy-btn inline-flex h-11 rounded-xl px-5 text-[14.5px]"
              >
                <HugeiconsIcon icon={SparklesIcon} className="size-4" />
                <span>Open dashboard</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="ef-glossy-btn inline-flex h-11 rounded-xl px-5 text-[14.5px]"
              >
                <HugeiconsIcon icon={SparklesIcon} className="size-4" />
                <span>Sign in with an invite</span>
              </button>
            )}

            <a
              href="#playground"
              className="ef-surface-btn inline-flex h-11 rounded-xl px-5 text-[14.5px]"
            >
              <HugeiconsIcon
                icon={PlayCircleIcon}
                className="size-4 text-[var(--ef-accent-ink)]"
              />
              <span>Try the demo</span>
            </a>
            <a href="#self-host" className="inline-flex min-h-11 items-center px-2 text-sm font-medium underline underline-offset-4">Self-host on Cloudflare</a>
          </div>
        </div>

        <p className="mt-8 text-center text-sm text-muted-foreground">Sample dashboard · Demo data</p>
        {/* Immediate Above-the-Fold 4-Card Living Widget Strip */}
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:mt-4 lg:grid-cols-4">
          {/* Widget 1: Completion Score Concentric Rings */}
          <div className="ef-soft-tray flex flex-col justify-between p-3">
            <div className="flex items-start justify-between px-1.5 pt-1">
              <div>
                <p className="text-[13px] font-medium text-[var(--ef-muted)]">
                  Completion rate
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-[28px] leading-none font-semibold tracking-[-0.03em] text-[var(--ef-ink)] tabular-nums">
                    94%
                  </span>
                  <span className="ef-pill-lime rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold tabular-nums">
                    +12.4%
                  </span>
                </div>
              </div>
              <span className="rounded-full bg-[var(--ef-island)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ef-muted)] shadow-xs">
                7 days
              </span>
            </div>

            {/* Concentric Apple-Health-inspired Rings (spacious center, 3 distinct hues) */}
            <div className="my-3 flex items-center justify-center">
              <div className="relative grid size-[132px] place-items-center">
                <svg
                  viewBox="0 0 132 132"
                  className="size-full -rotate-90"
                  aria-hidden="true"
                >
                  {/* Tracks */}
                  <circle
                    cx="66"
                    cy="66"
                    r="56"
                    fill="none"
                    stroke="rgba(132, 204, 22, 0.16)"
                    strokeWidth="7.5"
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r="45.5"
                    fill="none"
                    stroke="rgba(139, 92, 246, 0.2)"
                    strokeWidth="7.5"
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r="35"
                    fill="none"
                    stroke="rgba(14, 165, 233, 0.16)"
                    strokeWidth="7.5"
                  />

                  {/* Animated Active Arcs */}
                  <motion.circle
                    cx="66"
                    cy="66"
                    r="56"
                    fill="none"
                    stroke="#84cc16"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 56}
                    initial={{ strokeDashoffset: 2 * Math.PI * 56 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 56 * 0.08 }}
                    transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
                  />
                  <motion.circle
                    cx="66"
                    cy="66"
                    r="45.5"
                    fill="none"
                    stroke={accent.hex}
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 45.5}
                    initial={{ strokeDashoffset: 2 * Math.PI * 45.5 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 45.5 * 0.19 }}
                    transition={{
                      duration: 0.9,
                      delay: 0.08,
                      ease: EASE_OUT_EXPO,
                    }}
                  />
                  <motion.circle
                    cx="66"
                    cy="66"
                    r="35"
                    fill="none"
                    stroke="#0ea5e9"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 35}
                    initial={{ strokeDashoffset: 2 * Math.PI * 35 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 35 * 0.14 }}
                    transition={{
                      duration: 0.9,
                      delay: 0.16,
                      ease: EASE_OUT_EXPO,
                    }}
                  />
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10.5px] font-medium text-[var(--ef-muted)]">
                    Avg time
                  </span>
                  <span className="text-[15px] leading-tight font-semibold tracking-tight text-[var(--ef-ink)] tabular-nums">
                    42s
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: "Opened", value: "260", dot: "#84cc16" },
                { label: "Finished", value: "244", dot: accent.hex },
                { label: "Verified", value: "238", dot: "#0ea5e9" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="ef-white-island px-2.5 py-2 text-left"
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--ef-muted)]">
                    <span
                      className="size-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: stat.dot }}
                    />
                    <span className="truncate">{stat.label}</span>
                  </div>
                  <p className="mt-0.5 text-[13.5px] font-semibold text-[var(--ef-ink)] tabular-nums">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Widget 2: Weekly Responses Capsule Bars */}
          <div className="ef-soft-tray flex flex-col justify-between p-3">
            <div className="flex items-start justify-between px-1.5 pt-1">
              <div>
                <p className="text-[13px] font-medium text-[var(--ef-muted)]">
                  Responses this week
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <RollingCounter
                    value={1248}
                    className="text-[28px] leading-none font-semibold tracking-[-0.03em] text-[var(--ef-ink)]"
                  />
                  <span className="ef-pill-lime rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold tabular-nums">
                    +18.4%
                  </span>
                </div>
              </div>
              <span className="rounded-full bg-[var(--ef-island)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ef-ink)] tabular-nums shadow-xs">
                {activeDayData.day}: {activeDayData.count}
              </span>
            </div>

            <div className="ef-white-island mt-3 flex flex-1 flex-col justify-end p-3.5">
              <div className="grid h-[126px] grid-cols-7 items-end gap-2">
                {PULSE_DAYS.map((d, idx) => {
                  const selected = idx === activeDay;
                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => setActiveDay(idx)}
                      onMouseEnter={() => setActiveDay(idx)}
                      aria-label={`${d.day}: ${d.count} responses`}
                      className="group flex h-full flex-col items-center justify-end gap-1.5 focus-visible:outline-none"
                    >
                      <div className="relative flex h-full w-full items-end overflow-hidden rounded-full bg-[var(--ef-tray-deep)] p-[2px]">
                        <motion.span
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: d.pct / 100 }}
                          transition={{
                            duration: 0.45,
                            delay: idx * 0.04,
                            ease: EASE_OUT_EXPO,
                          }}
                          style={{
                            transformOrigin: "bottom",
                            background: selected
                              ? `linear-gradient(180deg, color-mix(in srgb, ${accent.hex} 78%, white 22%) 0%, ${accent.hex} 100%)`
                              : "color-mix(in srgb, var(--ef-accent) 32%, transparent)",
                          }}
                          className="block h-full w-full rounded-full transition-colors duration-150"
                        />
                      </div>
                      <span
                        className={cn(
                          "text-[11px] font-medium transition-colors",
                          selected
                            ? "text-[var(--ef-ink)]"
                            : "text-[var(--ef-faint)]"
                        )}
                      >
                        {d.day.slice(0, 1)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Widget 3: Real Interactive One-Tap Quick Rating Card */}
          <div className="ef-soft-tray flex flex-col justify-between p-3">
            <div className="flex items-center justify-between px-1.5 pt-1">
              <p className="text-[13px] font-medium text-[var(--ef-muted)]">
                Quick question
              </p>
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-[11.5px] font-semibold transition-colors",
                  ratedNow
                    ? "ef-pill-lime"
                    : "bg-[var(--ef-island)] text-[var(--ef-muted)]"
                )}
              >
                {ratedNow ? "Vote saved" : "Interactive"}
              </span>
            </div>

            <div className="ef-white-island mt-3 flex flex-1 flex-col justify-between p-4">
              <div>
                <p className="text-[15.5px] leading-snug font-semibold tracking-[-0.015em] text-[var(--ef-ink)]">
                  How smooth was check-in at the meetup?
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--ef-muted)]">
                  Tap a score to update the live average.
                </p>
              </div>

              <div className="my-4 grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((num) => {
                  const selected = rating === num;
                  return (
                    <motion.button
                      key={num}
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => handleRate(num)}
                      className={cn(
                        "flex h-10 items-center justify-center rounded-xl text-[14px] font-semibold tabular-nums transition-colors duration-150",
                        selected
                          ? "text-white shadow-xs"
                          : "bg-[var(--ef-tray)] text-[var(--ef-ink)] hover-fine:bg-[var(--ef-tray-deep)]"
                      )}
                      style={
                        selected
                          ? {
                              background: `linear-gradient(180deg, color-mix(in srgb, ${accent.hex} 88%, white 12%) 0%, ${accent.hex} 100%)`,
                              boxShadow: `0 6px 14px -6px ${accent.glowRgba}`,
                            }
                          : undefined
                      }
                    >
                      {num}
                    </motion.button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t border-[var(--ef-line-soft)] pt-2.5 text-[12px]">
                <span className="text-[var(--ef-muted)]">
                  {ratingCount} ratings
                </span>
                <span className="font-semibold text-[var(--ef-ink)] tabular-nums">
                  <RollingCounter value={ratingAverage} decimals={1} /> / 5.0
                </span>
              </div>
            </div>
          </div>

          {/* Widget 4: Google 1:1 Duplicate Guard Live Card */}
          <div className="ef-soft-tray flex flex-col justify-between p-3">
            <div className="flex items-center justify-between px-1.5 pt-1">
              <div className="flex items-center gap-1.5">
                <HugeiconsIcon
                  icon={Shield01Icon}
                  className="size-4 text-[var(--ef-accent-ink)]"
                />
                <p className="text-[13px] font-medium text-[var(--ef-muted)]">
                  Repeat-entry guard
                </p>
              </div>
              <span className="ef-pill-lime rounded-md px-2 py-0.5 text-[11px] font-semibold">
                Active
              </span>
            </div>

            <div className="ef-white-island mt-3 flex flex-1 flex-col justify-between p-3.5">
              <div className="space-y-2">
                {[
                  {
                    initials: "NP",
                    name: "Nadia Putri",
                    tone: "bg-[#e0f2fe] text-[#0369a1] dark:bg-sky-500/20 dark:text-sky-300",
                  },
                  {
                    initials: "BS",
                    name: "Budi Santoso",
                    tone: "bg-[#f3ecff] text-[#6d28d9] dark:bg-violet-500/20 dark:text-violet-300",
                  },
                ].map((guest) => (
                  <div
                    key={guest.name}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--ef-tray)] px-2.5 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "grid size-6 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold",
                          guest.tone
                        )}
                      >
                        {guest.initials}
                      </span>
                      <span className="truncate text-[12.5px] font-medium text-[var(--ef-ink)]">
                        {guest.name}
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <HugeiconsIcon
                        icon={CheckmarkCircle02Icon}
                        className="size-3.5"
                      />
                      Verified
                    </span>
                  </div>
                ))}

                <motion.div
                  animate={justBlocked ? { x: [0, -3, 3, -2, 0] } : { x: 0 }}
                  transition={{ duration: 0.28 }}
                  className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2"
                  style={{ backgroundColor: "var(--ef-rose-bg)" }}
                >
                  <span
                    className="truncate text-[12px] font-medium"
                    style={{ color: "var(--ef-rose-ink)" }}
                  >
                    Repeat submit
                  </span>
                  <span
                    className="shrink-0 rounded-md bg-white/70 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums dark:bg-black/25"
                    style={{ color: "var(--ef-rose-ink)" }}
                  >
                    {blockedCount} blocked
                  </span>
                </motion.div>
              </div>

              <button
                type="button"
                onClick={handleSimulateDuplicate}
                className="ef-surface-btn mt-3 flex h-9 w-full rounded-lg text-[12px]"
              >
                Test repeat entry
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
