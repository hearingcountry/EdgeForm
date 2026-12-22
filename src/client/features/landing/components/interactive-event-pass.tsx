import * as React from "react";
import { motion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowUpRight01Icon,
  CheckmarkCircle02Icon,
  QrCodeIcon,
  RefreshIcon,
  Shield01Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/client/lib/utils";
import type { LandingAccentPreset } from "./theme-orb-dock";

type TicketWorld = "minimal" | "craft" | "retro" | "toy";

const WORLDS: Array<{ id: TicketWorld; label: string; caption: string }> = [
  {
    id: "minimal",
    label: "Minimal",
    caption: "Crisp hairline borders, airy whitespace, zero visual noise.",
  },
  {
    id: "craft",
    label: "Craft",
    caption: "Soft elevation, subtle accent glow, balanced tactile contrast.",
  },
  {
    id: "retro",
    label: "Retro",
    caption: "Offset ink border, stamp-press feedback, playful ticket stub.",
  },
  {
    id: "toy",
    label: "Toy",
    caption: "Rounded tactile depth, elastic spring movement, playful geometry.",
  },
];

const WORLD_SPRING = { type: "spring", stiffness: 380, damping: 26 } as const;
const FLIP_SPRING = { type: "spring", stiffness: 260, damping: 24 } as const;

const QR_MATRIX = [
  "11111010111",
  "10001001001",
  "10101011101",
  "10001010101",
  "11111001011",
  "00000010100",
  "10110110111",
  "01001001001",
  "11111011010",
  "10001010111",
  "11111001101",
];

interface InteractiveEventPassProps {
  accent?: LandingAccentPreset;
}

/**
 * InteractiveEventPass — tactile 4-world RSVP pass with live guest binding,
 * elastic confirmation feedback, live theme orb adaptation, and 3D QR flip.
 */
export function InteractiveEventPass({ accent }: InteractiveEventPassProps) {
  const [world, setWorld] = React.useState<TicketWorld>("craft");
  const [name, setName] = React.useState("Nadia Putri");
  const [email, setEmail] = React.useState("nadia@gmail.com");
  const [booked, setBooked] = React.useState(false);
  const [flipped, setFlipped] = React.useState(false);

  const activeWorldMeta = WORLDS.find((w) => w.id === world) ?? WORLDS[1]!;
  const accentHex = accent?.hex ?? "#7c3aed";
  const accentGlow = accent?.glowRgba ?? "rgba(124, 58, 237, 0.34)";

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    setBooked(true);
  };

  const ticketRadius =
    world === "minimal"
      ? "rounded-2xl"
      : world === "craft"
        ? "rounded-[20px]"
        : world === "retro"
          ? "rounded-xl"
          : "rounded-[28px]";

  const ticketShellStyle =
    world === "minimal"
      ? "border border-[var(--ef-border)] bg-[var(--ef-island)] shadow-xs"
      : world === "craft"
        ? "border border-[var(--ef-accent-border)] bg-[var(--ef-island)] shadow-[0_14px_34px_-18px_rgba(15,23,42,0.16),0_2px_6px_rgba(9,9,11,0.05)] dark:shadow-[0_18px_38px_-18px_rgba(0,0,0,0.65)]"
        : world === "retro"
          ? "border-2 border-[#0f172a] bg-[#fcfdff] text-[#0f172a] dark:border-white/75 dark:bg-[#171c28] dark:text-white"
          : "border border-[var(--ef-accent-border)] bg-[var(--ef-island)] shadow-[0_18px_40px_-18px_rgba(15,23,42,0.18),inset_0_2px_0_rgba(255,255,255,0.85)] dark:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.1)]";

  return (
    <div className="ef-specimen-frame p-4 sm:p-5">
      {/* Top 4-World Style Switcher */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="space-y-0.5">
          <p className="text-[15px] font-semibold text-[var(--ef-ink)]">
            Interactive RSVP pass preview
          </p>
          <p className="text-[13px] text-[var(--ef-muted)]">
            {activeWorldMeta.caption}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Pass visual style"
          className="ef-seg"
        >
          {WORLDS.map((w) => {
            const active = w.id === world;
            return (
              <button
                key={w.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-pressed={active}
                onClick={() => setWorld(w.id)}
                className="relative"
              >
                {active && (
                  <motion.span
                    layoutId="ovio-world-pill"
                    transition={WORLD_SPRING}
                    aria-hidden="true"
                    className="ef-seg-pill"
                  />
                )}
                <span className="relative">{w.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Soft Recessed Tactile Showcase Tray */}
      <div
        className="ef-soft-tray relative overflow-hidden p-4 sm:p-8"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, color-mix(in srgb, ${accentHex} 18%, transparent) 1px, transparent 0)`,
          backgroundSize: "18px 18px",
        }}
      >
        <div className="mx-auto grid max-w-4xl items-stretch gap-4 lg:grid-cols-12">
          {/* LEFT: Main Pass Card with 3D Flip for QR Code */}
          <div className="lg:col-span-7" style={{ perspective: "1200px" }}>
            <motion.div
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={FLIP_SPRING}
              style={{ transformStyle: "preserve-3d" }}
              className="relative h-full min-h-[272px]"
            >
              {/* FRONT FACE */}
              <div
                style={{
                  backfaceVisibility: "hidden",
                  boxShadow:
                    world === "retro" ? `5px 5px 0px ${accentHex}` : undefined,
                }}
                className={cn(
                  "flex h-full overflow-hidden p-4 transition-[border-radius,box-shadow] duration-200 sm:p-5",
                  ticketRadius,
                  ticketShellStyle
                )}
              >
                {/* Left Geometric Accent Artwork Strip */}
                <div
                  aria-hidden="true"
                  style={{
                    background: `linear-gradient(180deg, color-mix(in srgb, ${accentHex} 88%, white 12%) 0%, ${accentHex} 100%)`,
                  }}
                  className={cn(
                    "relative mr-4 hidden w-20 shrink-0 overflow-hidden p-2 sm:flex sm:flex-col sm:justify-between",
                    world === "toy"
                      ? "rounded-[18px]"
                      : world === "retro"
                        ? "rounded-md border border-[#0f172a]"
                        : "rounded-xl"
                  )}
                >
                  <div className="grid grid-cols-2 gap-1.5">
                    <span className="aspect-square rounded-full bg-[#d9f99d]" />
                    <span className="aspect-square rounded-md bg-white/90" />
                    <span className="aspect-square rounded-md bg-[#38bdf8]" />
                    <span className="aspect-square rounded-full bg-[#0f172a]/85" />
                    <span className="aspect-square rounded-full bg-white/30" />
                    <span className="aspect-square rounded-md bg-[#f472b6]" />
                  </div>
                  <div className="ef-mono rounded-md bg-white/95 px-1.5 py-1 text-center text-[9.5px] font-semibold tracking-wider text-[#0f172a]">
                    EF-2026
                  </div>
                </div>

                {/* Pass Content */}
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[12.5px] font-medium text-[var(--ef-muted)]">
                      Event pass
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setFlipped(true)}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold transition-colors",
                        world === "toy"
                          ? "rounded-xl bg-[var(--ef-accent-soft)] text-[var(--ef-accent-ink)]"
                          : world === "retro"
                            ? "rounded-md border border-[#0f172a] bg-[var(--ef-accent-soft)] text-[var(--ef-accent-ink)] dark:border-white/50"
                            : "rounded-xl border border-[var(--ef-accent-border)] bg-[var(--ef-accent-soft)] text-[var(--ef-accent-ink)] hover-fine:bg-[var(--ef-accent)] hover-fine:text-white"
                      )}
                    >
                      <HugeiconsIcon icon={QrCodeIcon} className="size-3.5" />
                      <span>Show QR</span>
                    </motion.button>
                  </div>

                  <div>
                    <h4 className="text-[20px] font-semibold tracking-[-0.02em] sm:text-[23px]">
                      Design &amp; Builders Meetup
                    </h4>

                    <div className="mt-3 grid grid-cols-3 gap-2 border-y border-[var(--ef-line-soft)] py-2.5 text-[12px]">
                      <div>
                        <span className="block text-[11px] text-[var(--ef-faint)]">
                          Access
                        </span>
                        <span className="font-semibold">1 per person</span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[var(--ef-faint)]">
                          Format
                        </span>
                        <span className="font-semibold">In-person</span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[var(--ef-faint)]">
                          Entry
                        </span>
                        <span className="font-semibold text-[var(--ef-accent-ink)]">
                          Free RSVP
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 text-[12.5px]">
                      <span className="mr-2 text-[11px] text-[var(--ef-faint)]">
                        Guest
                      </span>
                      <span className="truncate font-semibold text-[var(--ef-ink)]">
                        {name.trim() || "Your name"}
                      </span>
                    </div>

                    {booked && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.88, rotate: -4 }}
                        animate={{ opacity: 1, scale: 1, rotate: -2 }}
                        transition={WORLD_SPRING}
                        className="ef-pill-lime inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-[11.5px] font-semibold"
                      >
                        <HugeiconsIcon
                          icon={CheckmarkCircle02Icon}
                          className="size-3.5"
                        />
                        Confirmed
                      </motion.span>
                    )}
                  </div>
                </div>
              </div>

              {/* BACK FACE (QR CODE) */}
              <div
                style={{
                  backfaceVisibility: "hidden",
                  transform: "rotateY(180deg)",
                  boxShadow:
                    world === "retro" ? `5px 5px 0px ${accentHex}` : undefined,
                }}
                className={cn(
                  "absolute inset-0 flex flex-col items-center justify-between p-5 text-center",
                  ticketRadius,
                  ticketShellStyle
                )}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="ef-mono text-[11.5px] text-[var(--ef-muted)]">
                    /f/meetup-rsvp
                  </span>
                  <button
                    type="button"
                    onClick={() => setFlipped(false)}
                    className="ef-surface-btn inline-flex h-7 rounded-lg px-2.5 text-[12px]"
                  >
                    <HugeiconsIcon icon={RefreshIcon} className="size-3" />
                    <span>Flip back</span>
                  </button>
                </div>

                <div className="my-2 rounded-2xl border border-[var(--ef-accent-border)] bg-white p-3 shadow-xs">
                  <svg
                    viewBox="0 0 110 110"
                    className="size-28"
                    aria-label="Form QR code preview"
                  >
                    {QR_MATRIX.map((row, r) =>
                      row.split("").map((cell, c) =>
                        cell === "1" ? (
                          <rect
                            key={`${r}-${c}`}
                            x={c * 10 + 1}
                            y={r * 10 + 1}
                            width="8"
                            height="8"
                            rx={world === "toy" ? "2.5" : "1.2"}
                            fill="#0f172a"
                          />
                        ) : null
                      )
                    )}
                  </svg>
                </div>

                <p className="text-[12px] text-[var(--ef-muted)]">
                  Scan or share your link to collect verified responses
                  instantly.
                </p>
              </div>
            </motion.div>
          </div>

          {/* RIGHT: Detachable Interactive RSVP Stub */}
          <motion.form
            onSubmit={handleBook}
            animate={booked ? { x: 6, rotate: 1.2 } : { x: 0, rotate: 0 }}
            transition={WORLD_SPRING}
            style={{
              boxShadow:
                world === "retro" ? `5px 5px 0px ${accentHex}` : undefined,
            }}
            className={cn(
              "flex flex-col justify-between p-4 transition-[border-radius,box-shadow] duration-200 sm:p-5 lg:col-span-5",
              ticketRadius,
              ticketShellStyle
            )}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--ef-muted)]">
                <span className="ef-mono"># EF-260918</span>
                <span className="inline-flex items-center gap-1 font-medium text-[var(--ef-accent-ink)]">
                  <HugeiconsIcon icon={Shield01Icon} className="size-3.5" />
                  <span>1 per account</span>
                </span>
              </div>

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (booked) setBooked(false);
                  }}
                  placeholder="Full name"
                  aria-label="Attendee full name"
                  className={cn(
                    "h-10 w-full border border-[var(--ef-border-strong)] bg-[var(--ef-tray)] px-3.5 text-[14px] text-[var(--ef-ink)] outline-none transition-[border-color,box-shadow,background-color] focus:border-[var(--ef-accent)] focus:bg-[var(--ef-island)] focus:ring-2 focus:ring-[var(--ef-accent)]/18",
                    world === "toy" ? "rounded-2xl" : "rounded-xl"
                  )}
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (booked) setBooked(false);
                  }}
                  placeholder="Email address"
                  aria-label="Attendee email"
                  className={cn(
                    "h-10 w-full border border-[var(--ef-border-strong)] bg-[var(--ef-tray)] px-3.5 text-[14px] text-[var(--ef-ink)] outline-none transition-[border-color,box-shadow,background-color] focus:border-[var(--ef-accent)] focus:bg-[var(--ef-island)] focus:ring-2 focus:ring-[var(--ef-accent)]/18",
                    world === "toy" ? "rounded-2xl" : "rounded-xl"
                  )}
                />
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {booked ? (
                <div className="ef-pill-lime flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-[12.5px] font-semibold">
                  <span>Spot saved for {name.trim() || "you"}!</span>
                  <button
                    type="button"
                    onClick={() => setBooked(false)}
                    className="underline underline-offset-2"
                  >
                    Reset
                  </button>
                </div>
              ) : (
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  transition={WORLD_SPRING}
                  style={{
                    background: `linear-gradient(180deg, color-mix(in srgb, ${accentHex} 90%, white 10%) 0%, ${accentHex} 100%)`,
                    boxShadow:
                      world === "retro"
                        ? "3px 3px 0px #0f172a"
                        : `inset 0 1px 0 rgba(255,255,255,0.28), 0 8px 18px -8px ${accentGlow}`,
                  }}
                  className={cn(
                    "flex w-full items-center justify-between px-4 py-3 text-left text-[14px] font-semibold text-white transition-[filter] hover-fine:brightness-105",
                    world === "toy"
                      ? "rounded-2xl"
                      : world === "retro"
                        ? "rounded-lg border-2 border-[#0f172a]"
                        : "rounded-xl"
                  )}
                >
                  <span>Reserve your spot</span>
                  <span className="grid size-7 place-items-center rounded-full bg-white/20">
                    <HugeiconsIcon
                      icon={ArrowUpRight01Icon}
                      className="size-4"
                    />
                  </span>
                </motion.button>
              )}
            </div>
          </motion.form>
        </div>
      </div>
    </div>
  );
}
