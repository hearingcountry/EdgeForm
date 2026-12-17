import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  CheckmarkCircle02Icon,
  RefreshIcon,
  Shield01Icon,
  SmartPhone01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/client/lib/utils";
import { Kbd } from "@/client/components/ui/kbd";
import {
  EASE_OUT_EXPO,
  SPRING_LIQUID,
  SPRING_SNAPPY,
} from "@/client/components/motion/micro-primitives";
import type { LandingAccentPreset } from "./theme-orb-dock";

interface StudioQuestion {
  id: string;
  type: "short_text" | "single_choice" | "rating";
  typeLabel: string;
  dotColor: string;
  label: string;
  helper: string;
  placeholder?: string;
  choices?: string[];
}

const INITIAL_QUESTIONS: StudioQuestion[] = [
  {
    id: "q-name",
    type: "short_text",
    typeLabel: "Short text",
    dotColor: "#7c3aed",
    label: "What name should we print on your badge?",
    helper: "A first name or handle is plenty.",
    placeholder: "e.g. Nadia Putri",
  },
  {
    id: "q-track",
    type: "single_choice",
    typeLabel: "Single choice",
    dotColor: "#8b5cf6",
    label: "Which evening table are you joining?",
    helper: "Pick one track so we can save your seat.",
    choices: [
      "Product & UX Design",
      "Engineering & Edge Infrastructure",
      "Founders & Indie Builders",
    ],
  },
  {
    id: "q-rating",
    type: "rating",
    typeLabel: "Rating scale",
    dotColor: "#84cc16",
    label: "How excited are you for the live demos?",
    helper: "1 means curious, 5 means front row.",
  },
];

type PreviewView = "conversational" | "classic" | "mobile";

interface LiveStudioShowcaseProps {
  accent: LandingAccentPreset;
}

export function LiveStudioShowcase({ accent }: LiveStudioShowcaseProps) {
  const [questions, setQuestions] =
    React.useState<StudioQuestion[]>(INITIAL_QUESTIONS);
  const [step, setStep] = React.useState(0);
  const [view, setView] = React.useState<PreviewView>("conversational");
  const [googleLock, setGoogleLock] = React.useState(true);
  const [submitted, setSubmitted] = React.useState(false);
  const [responseCount, setResponseCount] = React.useState(244);
  const [answers, setAnswers] = React.useState<Record<string, string | number>>({
    "q-name": "",
    "q-track": "Engineering & Edge Infrastructure",
    "q-rating": 5,
  });

  const activeQuestion = questions[step] ?? questions[0]!;
  const progressPct = submitted
    ? 100
    : Math.round(((step + 1) / questions.length) * 100);

  const updateQuestionLabel = (id: string, nextLabel: string) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, label: nextLabel } : q))
    );
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved!);
      return next;
    });
    if (step === idx) setStep(target);
    else if (step === target) setStep(idx);
  };

  const handleSubmit = () => {
    setSubmitted(true);
    setResponseCount((c) => c + 1);
  };

  const handleNext = () => {
    if (step < questions.length - 1) {
      setStep((s) => s + 1);
    } else {
      handleSubmit();
    }
  };

  const handleReset = () => {
    setSubmitted(false);
    setStep(0);
  };

  const isMobileFrame = view === "mobile";
  const isClassic = view === "classic";

  return (
    <section
      id="playground"
      aria-labelledby="playground-heading"
      className="relative scroll-mt-20 overflow-hidden pt-20 pb-12 lg:pt-24 lg:pb-14"
    >
      {/* Capiler-inspired Atmospheric Violet Horizon Band spanning upper showcase and dissolving cleanly into canvas */}
      <div
        aria-hidden="true"
        className="ef-violet-band pointer-events-none absolute inset-x-0 top-0 h-[690px] overflow-hidden sm:h-[620px]"
      >
        <img
          src="/assets/studio-violet-horizon.jpg"
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center opacity-95 select-none"
        />
        <div className="ef-violet-band-fade absolute inset-0" />
      </div>

      <div className="relative mx-auto max-w-[1220px] px-4 sm:px-6 lg:px-8">
        {/* Asymmetric 2-Column Editorial Header (Left Title + Right Pitch & Tactile Mode Switcher) */}
        <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-4 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/18 bg-white/10 px-3.5 py-1 text-[12.5px] font-medium text-white/90 backdrop-blur-md">
              <span className="size-2 rounded-full bg-[#bef264]" />
              <span>Interactive form studio</span>
            </span>
            <h2
              id="playground-heading"
              className="text-[34px] leading-[1.08] font-medium tracking-[-0.03em] text-white sm:text-[44px] lg:text-[48px]"
            >
              Build on one side, answer live on the other.
            </h2>
          </div>

          <div className="flex flex-col items-start gap-5 lg:col-span-6 lg:pl-6">
            <p className="max-w-[48ch] text-[15.5px] leading-[1.65] text-white/80">
              Retype any question title, change its order, or switch between
              Conversational, Classic, and Mobile views — every edit reflects in
              real time before you publish.
            </p>

            {/* High-Contrast Frosted Dark-Plum Mode Switcher (fits cleanly on 1 line on mobile!) */}
            <div
              className="inline-flex items-center gap-1 rounded-2xl border border-white/22 bg-[#160f28]/75 p-1.5 shadow-lg backdrop-blur-md"
              role="group"
              aria-label="Form preview mode"
            >
              {(
                [
                  { id: "conversational", label: "Conversational" },
                  { id: "classic", label: "Classic" },
                  { id: "mobile", label: "Mobile" },
                ] as const
              ).map((opt) => {
                const active = view === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setView(opt.id);
                      if (submitted) setSubmitted(false);
                    }}
                    className={cn(
                      "relative inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:px-3.5",
                      active
                        ? "text-[#0a0d14]"
                        : "text-white/90 hover-fine:text-white"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="studio-view-pill"
                        className="absolute inset-0 rounded-xl bg-white shadow-sm"
                        transition={SPRING_LIQUID}
                      />
                    )}
                    <span className="relative inline-flex items-center gap-1.5">
                      {opt.id === "mobile" && (
                        <HugeiconsIcon
                          icon={SmartPhone01Icon}
                          className="size-3.5"
                        />
                      )}
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Elevated Crisp White Interactive Studio Frame rising out of the Violet Horizon */}
        <div className="ef-specimen-frame mt-10 p-3 shadow-[0_24px_64px_-24px_rgba(17,12,28,0.42)] sm:p-4 lg:mt-12">
          <div className="ef-soft-tray grid grid-cols-1 gap-3.5 p-3 sm:p-4 lg:grid-cols-12">
            {/* LEFT: Live Respondent Canvas */}
            <div className="flex flex-col justify-between lg:col-span-7">
              <motion.div
                layout
                transition={SPRING_SNAPPY}
                className={cn(
                  "ef-white-island flex min-h-[450px] flex-col justify-between p-5 sm:p-7",
                  isMobileFrame
                    ? "mx-auto w-full max-w-[356px] rounded-[28px] border-[3px] border-[var(--ef-border-strong)] p-5 shadow-lg"
                    : "w-full"
                )}
              >
                {/* Top live form bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                  <div className="flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: accent.hex }}
                    />
                    <span className="text-[13.5px] font-semibold text-[var(--ef-ink)]">
                      Builders Meetup RSVP
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="ef-pill-lime rounded-md px-2 py-0.5 text-[11.5px] font-semibold tabular-nums">
                      {responseCount} saved
                    </span>
                    {googleLock && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ef-tray)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--ef-muted)]">
                        <HugeiconsIcon
                          icon={Shield01Icon}
                          className="size-3 text-emerald-600 dark:text-emerald-400"
                        />
                        Verified
                      </span>
                    )}
                  </div>
                </div>

                {/* Form body */}
                {submitted ? (
                  <motion.div
                    key="submitted"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                    className="my-auto space-y-4 py-6"
                  >
                    <span className="ef-pill-lime inline-flex size-12 items-center justify-center rounded-2xl">
                      <HugeiconsIcon
                        icon={CheckmarkCircle02Icon}
                        className="size-6"
                      />
                    </span>
                    <div className="space-y-1.5">
                      <h3 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--ef-ink)]">
                        See you there
                        {answers["q-name"]
                          ? `, ${String(answers["q-name"])}`
                          : ""}
                        !
                      </h3>
                      <p className="max-w-md text-[14px] leading-relaxed text-[var(--ef-muted)]">
                        {googleLock
                          ? "Your spot is confirmed and locked to one entry per Google account. Edit any question on the right to test again."
                          : "Response recorded cleanly in Cloudflare D1. Turn on Google verification on the right to prevent repeat entries."}
                      </p>
                    </div>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={handleReset}
                        className="ef-glossy-btn inline-flex h-9 rounded-xl px-4 text-[13px]"
                      >
                        <HugeiconsIcon
                          icon={RefreshIcon}
                          className="size-3.5"
                        />
                        <span>Try again</span>
                      </button>
                    </div>
                  </motion.div>
                ) : isClassic ? (
                  <div className="my-auto space-y-5 py-2">
                    {questions.map((q, idx) => (
                      <div key={q.id} className="space-y-2">
                        <label className="block text-[14px] font-semibold text-[var(--ef-ink)]">
                          <span className="mr-1.5 text-[var(--ef-faint)] tabular-nums">
                            {idx + 1}.
                          </span>
                          {q.label || "Untitled question"}
                        </label>

                        {q.type === "short_text" && (
                          <input
                            type="text"
                            value={String(answers[q.id] ?? "")}
                            onChange={(e) =>
                              setAnswers((prev) => ({
                                ...prev,
                                [q.id]: e.target.value,
                              }))
                            }
                            placeholder={q.placeholder}
                            className="h-10 w-full rounded-xl border border-[var(--ef-border-strong)] bg-[var(--ef-tray)] px-3.5 text-[14px] text-[var(--ef-ink)] outline-none transition-[border-color,box-shadow] focus:border-[var(--ef-accent)] focus:bg-[var(--ef-island)] focus:ring-2 focus:ring-[var(--ef-accent)]/18"
                          />
                        )}

                        {q.type === "single_choice" && (
                          <div className="grid gap-1.5 sm:grid-cols-3">
                            {(q.choices ?? []).map((choice) => {
                              const selected = answers[q.id] === choice;
                              return (
                                <button
                                  key={choice}
                                  type="button"
                                  onClick={() =>
                                    setAnswers((prev) => ({
                                      ...prev,
                                      [q.id]: choice,
                                    }))
                                  }
                                  className={cn(
                                    "rounded-xl border px-3 py-2 text-left text-[12.5px] font-medium transition-colors active:scale-[0.98]",
                                    selected
                                      ? "border-transparent text-white"
                                      : "border-[var(--ef-border)] bg-[var(--ef-tray)] text-[var(--ef-ink)] hover-fine:bg-[var(--ef-tray-deep)]"
                                  )}
                                  style={
                                    selected
                                      ? { backgroundColor: accent.hex }
                                      : undefined
                                  }
                                >
                                  {choice}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {q.type === "rating" && (
                          <div className="grid max-w-[260px] grid-cols-5 gap-1.5">
                            {[1, 2, 3, 4, 5].map((num) => {
                              const selected = answers[q.id] === num;
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  onClick={() =>
                                    setAnswers((prev) => ({
                                      ...prev,
                                      [q.id]: num,
                                    }))
                                  }
                                  className={cn(
                                    "h-9 rounded-xl text-[13px] font-semibold tabular-nums transition-colors active:scale-95",
                                    selected
                                      ? "text-white"
                                      : "bg-[var(--ef-tray)] text-[var(--ef-ink)] hover-fine:bg-[var(--ef-tray-deep)]"
                                  )}
                                  style={
                                    selected
                                      ? { backgroundColor: accent.hex }
                                      : undefined
                                  }
                                >
                                  {num}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleSubmit}
                        className="ef-glossy-btn inline-flex h-10 rounded-xl px-5 text-[13.5px]"
                      >
                        <span>Submit response</span>
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          className="size-4"
                        />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Conversational & Mobile Frame Live Step Player */
                  <>
                    {/* Crisp rounded progress pill */}
                    <div className="flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--ef-tray-deep)]">
                        <motion.div
                          animate={{ scaleX: progressPct / 100 }}
                          transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                          style={{
                            transformOrigin: "left",
                            backgroundColor: accent.hex,
                          }}
                          className="h-full w-full rounded-full"
                        />
                      </div>
                      <span className="text-[12px] font-medium text-[var(--ef-muted)] tabular-nums">
                        {step + 1} of {questions.length}
                      </span>
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={activeQuestion.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                        className="my-7 space-y-5"
                      >
                        <div className="space-y-1.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ef-tray)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--ef-muted)]">
                            <span
                              className="size-1.5 rounded-full"
                              style={{ backgroundColor: accent.hex }}
                            />
                            Question {step + 1}
                          </span>
                          <h3
                            className={cn(
                              "font-semibold tracking-[-0.025em] text-[var(--ef-ink)]",
                              isMobileFrame
                                ? "text-[20px] leading-snug"
                                : "text-[24px] leading-snug sm:text-[26px]"
                            )}
                          >
                            {activeQuestion.label || "Untitled question"}
                          </h3>
                          <p className="text-[13.5px] text-[var(--ef-muted)]">
                            {activeQuestion.helper}
                          </p>
                        </div>

                        {activeQuestion.type === "short_text" && (
                          <input
                            type="text"
                            value={String(answers[activeQuestion.id] ?? "")}
                            onChange={(e) =>
                              setAnswers((prev) => ({
                                ...prev,
                                [activeQuestion.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleNext();
                              }
                            }}
                            placeholder={activeQuestion.placeholder}
                            className="h-12 w-full rounded-2xl border border-[var(--ef-border-strong)] bg-[var(--ef-tray)] px-4 text-[15px] text-[var(--ef-ink)] outline-none transition-[border-color,box-shadow,background-color] focus:border-[var(--ef-accent)] focus:bg-[var(--ef-island)] focus:ring-2 focus:ring-[var(--ef-accent)]/18"
                          />
                        )}

                        {activeQuestion.type === "single_choice" && (
                          <div className="grid gap-2">
                            {(activeQuestion.choices ?? []).map(
                              (choice, idx) => {
                                const selected =
                                  answers[activeQuestion.id] === choice;
                                return (
                                  <button
                                    key={choice}
                                    type="button"
                                    onClick={() =>
                                      setAnswers((prev) => ({
                                        ...prev,
                                        [activeQuestion.id]: choice,
                                      }))
                                    }
                                    className={cn(
                                      "flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-left text-[14px] font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.985]",
                                      selected
                                        ? "border-transparent text-white shadow-sm"
                                        : "border-[var(--ef-border)] bg-[var(--ef-tray)] text-[var(--ef-ink)] hover-fine:bg-[var(--ef-tray-deep)]"
                                    )}
                                    style={
                                      selected
                                        ? {
                                            background: `linear-gradient(180deg, color-mix(in srgb, ${accent.hex} 88%, white 12%) 0%, ${accent.hex} 100%)`,
                                            boxShadow: `0 8px 18px -10px ${accent.glowRgba}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    <span
                                      className={cn(
                                        "flex size-6 shrink-0 items-center justify-center rounded-lg text-[11.5px] font-semibold",
                                        selected
                                          ? "bg-white/20 text-white"
                                          : "bg-[var(--ef-island)] text-[var(--ef-muted)] shadow-xs"
                                      )}
                                    >
                                      {String.fromCharCode(65 + idx)}
                                    </span>
                                    <span className="flex-1">{choice}</span>
                                    {selected && (
                                      <HugeiconsIcon
                                        icon={Tick02Icon}
                                        className="size-4 shrink-0"
                                      />
                                    )}
                                  </button>
                                );
                              }
                            )}
                          </div>
                        )}

                        {activeQuestion.type === "rating" && (
                          <div className="grid grid-cols-5 gap-2">
                            {[1, 2, 3, 4, 5].map((num) => {
                              const selected =
                                answers[activeQuestion.id] === num;
                              return (
                                <motion.button
                                  key={num}
                                  type="button"
                                  whileTap={{ scale: 0.93 }}
                                  transition={SPRING_SNAPPY}
                                  onClick={() =>
                                    setAnswers((prev) => ({
                                      ...prev,
                                      [activeQuestion.id]: num,
                                    }))
                                  }
                                  className={cn(
                                    "flex h-12 items-center justify-center rounded-2xl text-[15px] font-semibold tabular-nums transition-colors duration-150",
                                    selected
                                      ? "text-white"
                                      : "bg-[var(--ef-tray)] text-[var(--ef-ink)] hover-fine:bg-[var(--ef-tray-deep)]"
                                  )}
                                  style={
                                    selected
                                      ? {
                                          backgroundColor: accent.hex,
                                          boxShadow: `0 8px 18px -8px ${accent.glowRgba}`,
                                        }
                                      : undefined
                                  }
                                >
                                  {num}
                                </motion.button>
                              );
                            })}
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>

                    <div className="flex items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleNext}
                          className="ef-glossy-btn inline-flex h-10 rounded-xl px-4 text-[13.5px]"
                        >
                          <span>
                            {step < questions.length - 1 ? "Next" : "Submit"}
                          </span>
                          <HugeiconsIcon
                            icon={ArrowRight01Icon}
                            className="size-4"
                          />
                        </button>
                        {!isMobileFrame && (
                          <span className="hidden items-center gap-1 text-[12px] text-[var(--ef-muted)] sm:inline-flex">
                            or press <Kbd>Enter</Kbd>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Previous question"
                          disabled={step === 0}
                          onClick={() => setStep((s) => Math.max(0, s - 1))}
                          className="ef-surface-btn grid size-9 place-items-center rounded-xl disabled:opacity-35"
                        >
                          <HugeiconsIcon
                            icon={ArrowUp01Icon}
                            className="size-4"
                          />
                        </button>
                        <button
                          type="button"
                          aria-label="Next question"
                          disabled={step >= questions.length - 1}
                          onClick={() =>
                            setStep((s) =>
                              Math.min(questions.length - 1, s + 1)
                            )
                          }
                          className="ef-surface-btn grid size-9 place-items-center rounded-xl disabled:opacity-35"
                        >
                          <HugeiconsIcon
                            icon={ArrowDown01Icon}
                            className="size-4"
                          />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </motion.div>
            </div>

            {/* RIGHT: Tactile Studio Outline Panel */}
            <div className="ef-white-island flex flex-col justify-between p-4 sm:p-5 lg:col-span-5">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--ef-ink)]">
                      Questions
                    </p>
                    <p className="text-[12px] text-[var(--ef-muted)]">
                      Click to focus, retype any title, or reorder.
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--ef-tray)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ef-muted)]">
                    Live sync
                  </span>
                </div>

                <div className="space-y-2">
                  {questions.map((q, idx) => {
                    const isActive = idx === step && !submitted;
                    return (
                      <div
                        key={q.id}
                        onClick={() => {
                          setSubmitted(false);
                          setStep(idx);
                        }}
                        className={cn(
                          "cursor-pointer rounded-2xl border p-3 transition-[border-color,background-color,box-shadow] duration-150",
                          isActive
                            ? "border-transparent bg-[var(--ef-accent-soft)] shadow-xs"
                            : "border-[var(--ef-border)] bg-[var(--ef-tray)]/75 hover-fine:bg-[var(--ef-tray)]"
                        )}
                        style={
                          isActive
                            ? {
                                boxShadow:
                                  "inset 0 0 0 1.5px var(--ef-accent-border)",
                              }
                            : undefined
                        }
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-[11.5px] font-medium text-[var(--ef-muted)]">
                            <span
                              className="grid size-5 place-items-center rounded-md text-[11px] font-semibold tabular-nums"
                              style={
                                isActive
                                  ? {
                                      backgroundColor: accent.hex,
                                      color: "#ffffff",
                                    }
                                  : {
                                      backgroundColor: "var(--ef-island)",
                                      color: "var(--ef-muted)",
                                    }
                              }
                            >
                              {idx + 1}
                            </span>
                            <span>{q.typeLabel}</span>
                          </span>

                          <div
                            className="flex items-center gap-0.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              aria-label={`Move question ${idx + 1} up`}
                              disabled={idx === 0}
                              onClick={() => moveQuestion(idx, -1)}
                              className="grid size-8 place-items-center rounded-lg text-[var(--ef-muted)] transition-colors hover-fine:bg-[var(--ef-island)] hover-fine:text-[var(--ef-ink)] disabled:opacity-25"
                            >
                              <HugeiconsIcon
                                icon={ArrowUp01Icon}
                                className="size-3.5"
                              />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move question ${idx + 1} down`}
                              disabled={idx === questions.length - 1}
                              onClick={() => moveQuestion(idx, 1)}
                              className="grid size-8 place-items-center rounded-lg text-[var(--ef-muted)] transition-colors hover-fine:bg-[var(--ef-island)] hover-fine:text-[var(--ef-ink)] disabled:opacity-25"
                            >
                              <HugeiconsIcon
                                icon={ArrowDown01Icon}
                                className="size-3.5"
                              />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={q.label}
                          aria-label={`Edit question ${idx + 1}`}
                          onChange={(e) =>
                            updateQuestionLabel(q.id, e.target.value)
                          }
                          className="w-full rounded-lg bg-transparent px-1 py-0.5 text-[13.5px] font-medium text-[var(--ef-ink)] outline-none focus:bg-[var(--ef-island)]"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Tactile Rule Toggle */}
              <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[var(--ef-tray)] px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--ef-ink)]">
                    One entry per Google account
                  </p>
                  <p className="text-[11.5px] text-[var(--ef-muted)]">
                    Verified on the server before saving
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={googleLock}
                  aria-label="Toggle one entry per Google account"
                  onClick={() => setGoogleLock((v) => !v)}
                  className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ef-accent)]"
                  style={{
                    backgroundColor: googleLock
                      ? accent.hex
                      : "var(--ef-border-strong)",
                  }}
                >
                  <motion.span
                    animate={{ x: googleLock ? 20 : 0 }}
                    transition={SPRING_SNAPPY}
                    className="block size-5 rounded-full bg-white shadow-sm"
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
