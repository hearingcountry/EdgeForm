import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  Shield01Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/client/lib/utils";
import {
  EASE_OUT_EXPO,
  RollingCounter,
  SPRING_LIQUID,
  SPRING_SNAPPY,
} from "@/client/components/motion/micro-primitives";
import type { LandingAccentPreset } from "./theme-orb-dock";

type PeriodKey = "7d" | "30d" | "all";

const FUNNEL_DATA: Record<
  PeriodKey,
  {
    delta: string;
    total: number;
    stages: Array<{
      id: string;
      label: string;
      count: number;
      pct: number;
      topH: number;
      botH: number;
    }>;
  }
> = {
  "7d": {
    delta: "+12.4%",
    total: 420,
    stages: [
      { id: "open", label: "Link opened", count: 420, pct: 100, topH: 132, botH: 102 },
      { id: "start", label: "Started", count: 311, pct: 74, topH: 102, botH: 82 },
      { id: "done", label: "Completed", count: 256, pct: 61, topH: 82, botH: 72 },
      { id: "verified", label: "Verified 1:1", count: 244, pct: 58, topH: 72, botH: 64 },
    ],
  },
  "30d": {
    delta: "+18.6%",
    total: 1640,
    stages: [
      { id: "open", label: "Link opened", count: 1640, pct: 100, topH: 132, botH: 108 },
      { id: "start", label: "Started", count: 1295, pct: 79, topH: 108, botH: 88 },
      { id: "done", label: "Completed", count: 1082, pct: 66, topH: 88, botH: 76 },
      { id: "verified", label: "Verified 1:1", count: 1033, pct: 63, topH: 76, botH: 68 },
    ],
  },
  all: {
    delta: "+31.2%",
    total: 5280,
    stages: [
      { id: "open", label: "Link opened", count: 5280, pct: 100, topH: 132, botH: 112 },
      { id: "start", label: "Started", count: 4329, pct: 82, topH: 112, botH: 92 },
      { id: "done", label: "Completed", count: 3696, pct: 70, topH: 92, botH: 80 },
      { id: "verified", label: "Verified 1:1", count: 3537, pct: 67, topH: 80, botH: 72 },
    ],
  },
};

// 14 cols x 5 rows realistic response intensity matrix (0..4)
const HEATMAP_CELLS = [
  1, 2, 0, 3, 2, 4, 3, 1, 2, 4, 3, 2, 1, 3,
  2, 3, 1, 2, 4, 3, 2, 2, 4, 3, 4, 2, 3, 4,
  0, 1, 3, 4, 3, 2, 1, 3, 3, 4, 2, 3, 4, 3,
  2, 4, 2, 3, 1, 4, 3, 2, 1, 3, 4, 4, 2, 4,
  1, 2, 3, 1, 2, 3, 4, 3, 2, 2, 3, 4, 3, 2,
];

interface SubmissionRow {
  id: string;
  initials: string;
  avatarClass: string;
  name: string;
  email: string;
  track: string;
  status: "verified" | "blocked" | "unverified";
  when: string;
}

const INITIAL_ROWS: SubmissionRow[] = [
  {
    id: "r1",
    initials: "NP",
    avatarClass:
      "bg-[#e0f2fe] text-[#0369a1] dark:bg-sky-500/20 dark:text-sky-300",
    name: "Nadia Putri",
    email: "nadia.putri@gmail.com",
    track: "Product & UX",
    status: "verified",
    when: "2m ago",
  },
  {
    id: "r2",
    initials: "BS",
    avatarClass:
      "bg-[#f3ecff] text-[#6d28d9] dark:bg-violet-500/20 dark:text-violet-300",
    name: "Budi Santoso",
    email: "budi.santoso@company.io",
    track: "Engineering",
    status: "verified",
    when: "6m ago",
  },
  {
    id: "r3",
    initials: "NP",
    avatarClass:
      "bg-[#ffe4e6] text-[#9f1239] dark:bg-rose-500/20 dark:text-rose-300",
    name: "Nadia Putri",
    email: "nadia.putri@gmail.com",
    track: "Product & UX",
    status: "blocked",
    when: "5m ago",
  },
  {
    id: "r4",
    initials: "RH",
    avatarClass:
      "bg-[#dcfce7] text-[#15803d] dark:bg-emerald-500/20 dark:text-emerald-300",
    name: "Raka Hakim",
    email: "raka.hakim@studio.dev",
    track: "Founders",
    status: "verified",
    when: "14m ago",
  },
  {
    id: "r5",
    initials: "AM",
    avatarClass:
      "bg-[#fef3c7] text-[#92400e] dark:bg-amber-500/20 dark:text-amber-300",
    name: "Alya Mahendra",
    email: "alya@designcraft.co",
    track: "Product & UX",
    status: "verified",
    when: "21m ago",
  },
];

const HEATMAP_LEVEL_CLASSES: Record<number, string> = {
  0: "bg-[var(--ef-tray-deep)]",
  1: "bg-[#ede9fe] dark:bg-violet-950/95",
  2: "bg-[#c4b5fd] dark:bg-violet-800/85",
  3: "bg-[#9366f9] dark:bg-violet-600",
  4: "bg-[#7c3aed] dark:bg-violet-400",
};

interface AnalyticsBentoProps {
  accent: LandingAccentPreset;
}

export function AnalyticsBento({ accent }: AnalyticsBentoProps) {
  const [period, setPeriod] = React.useState<PeriodKey>("7d");
  const [hoveredStage, setHoveredStage] = React.useState<string | null>(null);
  const [hoveredCell, setHoveredCell] = React.useState<number | null>(null);
  const [guardOn, setGuardOn] = React.useState(true);
  const [filter, setFilter] = React.useState<"all" | "verified" | "blocked">(
    "all"
  );
  const [rows, setRows] = React.useState<SubmissionRow[]>(INITIAL_ROWS);
  const [simCount, setSimCount] = React.useState(0);

  const activeFunnel = FUNNEL_DATA[period];
  const stageColors = ["#84cc16", accent.hex, "#0ea5e9", "#ec4899"];

  const visibleRows = React.useMemo(() => {
    if (filter === "all") return rows;
    if (filter === "verified")
      return rows.filter((r) => r.status === "verified");
    return rows.filter((r) => r.status !== "verified");
  }, [rows, filter]);

  const handleSimulateRepeat = () => {
    const nextIdx = simCount + 1;
    setSimCount(nextIdx);
    const newRow: SubmissionRow = guardOn
      ? {
          id: `sim-${nextIdx}`,
          initials: "BS",
          avatarClass:
            "bg-[#ffe4e6] text-[#9f1239] dark:bg-rose-500/20 dark:text-rose-300",
          name: "Budi Santoso",
          email: "budi.santoso@company.io",
          track: "Engineering",
          status: "blocked",
          when: "Just now",
        }
      : {
          id: `sim-${nextIdx}`,
          initials: "BS",
          avatarClass:
            "bg-[#fef3c7] text-[#92400e] dark:bg-amber-500/20 dark:text-amber-300",
          name: "Budi Santoso (repeat)",
          email: "budi.santoso@company.io",
          track: "Engineering",
          status: "unverified",
          when: "Just now",
        };
    setRows((prev) => [newRow, ...prev.slice(0, 6)]);
  };

  return (
    <section
      id="analytics"
      aria-labelledby="analytics-heading"
      className="relative scroll-mt-20 overflow-hidden pt-12 pb-20 lg:pt-14 lg:pb-24"
    >
      {/* Clean whisper-light precision optical grid behind Analytics heading only (zero clash) */}
      <div
        aria-hidden="true"
        className="ef-optical-grid pointer-events-none absolute inset-x-0 top-0 h-[420px]"
      />

      <div className="relative mx-auto max-w-[1220px] px-4 sm:px-6 lg:px-8">
        {/* Editorial Left-Aligned Section Header with Right Takeaway */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end lg:gap-12">
          <div className="max-w-[600px]">
            <h2
              id="analytics-heading"
              className="text-[32px] leading-[1.1] font-medium tracking-[-0.028em] text-[var(--ef-ink)] sm:text-[42px]"
            >
              Analytics that make every response worth reading
            </h2>
          </div>
          <p className="max-w-[44ch] text-[15px] leading-[1.6] text-[var(--ef-muted)]">
            Track drop-off funnels, daily answer velocity, and verified 1:1
            entries in one workspace — then export clean CSV or JSON in one
            click.
          </p>
        </div>

        {/* Top 2-Column Tactile Specimen Row */}
        <div className="mt-10 grid grid-cols-1 gap-5 lg:mt-12 lg:grid-cols-2">
          {/* LEFT CARD: Tapered Conversion Funnel (BoardUI-caliber juicy visual) */}
          <div className="ef-specimen-frame flex flex-col justify-between p-4 sm:p-5">
            <div className="ef-soft-tray p-4 sm:p-5">
              {/* Top Header Row */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[13.5px] font-medium text-[var(--ef-muted)]">
                    Form conversion funnel
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <RollingCounter
                      value={activeFunnel.total}
                      className="text-[30px] leading-none font-semibold tracking-[-0.03em] text-[var(--ef-ink)]"
                    />
                    <span className="ef-pill-lime rounded-md px-2 py-0.5 text-[12px] font-semibold tabular-nums">
                      {activeFunnel.delta}
                    </span>
                  </div>
                </div>

                {/* Period Pills */}
                <div
                  className="ef-seg"
                  role="group"
                  aria-label="Funnel timeframe"
                >
                  {(
                    [
                      { id: "7d", label: "7d" },
                      { id: "30d", label: "30d" },
                      { id: "all", label: "All" },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={period === p.id}
                      onClick={() => setPeriod(p.id)}
                    >
                      {period === p.id && (
                        <motion.span
                          layoutId="funnel-period-pill"
                          className="ef-seg-pill"
                          transition={SPRING_LIQUID}
                        />
                      )}
                      <span className="relative">{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tapered 4-Stage Ribbon SVG */}
              <div className="mt-6">
                <div className="relative h-[146px] w-full">
                  <svg
                    viewBox="0 0 480 146"
                    preserveAspectRatio="none"
                    className="h-full w-full overflow-visible"
                    aria-label="Form conversion funnel visualization"
                  >
                    {activeFunnel.stages.map((stage, idx) => {
                      const segW = 117;
                      const gap = 4;
                      const x0 = idx * (segW + gap);
                      const x1 = x0 + segW;
                      const cy = 73;
                      const y0Top = cy - stage.topH / 2;
                      const y0Bot = cy + stage.topH / 2;
                      const y1Top = cy - stage.botH / 2;
                      const y1Bot = cy + stage.botH / 2;
                      const cx1 = x0 + segW * 0.48;
                      const cx2 = x0 + segW * 0.56;
                      const d = `M ${x0} ${y0Top} C ${cx1} ${y0Top}, ${cx2} ${y1Top}, ${x1} ${y1Top} L ${x1} ${y1Bot} C ${cx2} ${y1Bot}, ${cx1} ${y0Bot}, ${x0} ${y0Bot} Z`;
                      const color = stageColors[idx] ?? accent.hex;
                      const dimmed =
                        hoveredStage !== null && hoveredStage !== stage.id;

                      return (
                        <g
                          key={stage.id}
                          onMouseEnter={() => setHoveredStage(stage.id)}
                          onMouseLeave={() => setHoveredStage(null)}
                          className="cursor-pointer transition-opacity duration-150"
                          style={{ opacity: dimmed ? 0.42 : 1 }}
                        >
                          {/* Subtle soft halo ribbon */}
                          <path
                            d={d}
                            fill={color}
                            opacity={0.18}
                            transform={`translate(0, 0) scale(1, 1.07)`}
                            style={{ transformOrigin: `${x0 + segW / 2}px 73px` }}
                          />
                          <path d={d} fill={color} />
                        </g>
                      );
                    })}
                  </svg>

                  {/* Floating Crisp White Percentage Pills over Ribbons */}
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-4 items-center gap-1">
                    {activeFunnel.stages.map((stage) => (
                      <div
                        key={stage.id}
                        className="flex items-center justify-center"
                      >
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[12px] font-semibold text-[#0a0d14] tabular-nums shadow-sm">
                          {stage.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4 Pure White Stat Islands Underneath */}
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {activeFunnel.stages.map((stage, idx) => {
                    const color = stageColors[idx] ?? accent.hex;
                    const highlighted = hoveredStage === stage.id;
                    return (
                      <div
                        key={stage.id}
                        onMouseEnter={() => setHoveredStage(stage.id)}
                        onMouseLeave={() => setHoveredStage(null)}
                        className={cn(
                          "ef-white-island cursor-pointer px-3 py-2.5 transition-[transform,box-shadow] duration-150",
                          highlighted && "-translate-y-0.5"
                        )}
                      >
                        <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--ef-muted)]">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="truncate">{stage.label}</span>
                        </div>
                        <p className="mt-1 text-[16px] font-semibold text-[var(--ef-ink)] tabular-nums">
                          {stage.count.toLocaleString()}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-1 pt-4">
              <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--ef-ink)]">
                Tapered completion funnel
              </h3>
              <p className="mt-1 text-[14px] leading-relaxed text-[var(--ef-muted)]">
                See immediately how many visitors opened your link, started
                answering, and completed a verified submission.
              </p>
            </div>
          </div>

          {/* RIGHT CARD: Live Response Heatmap & Velocity */}
          <div className="ef-specimen-frame flex flex-col justify-between p-4 sm:p-5">
            <div className="ef-soft-tray flex flex-1 flex-col justify-between p-4 sm:p-5">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[13.5px] font-medium text-[var(--ef-muted)]">
                      Responses collected
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <RollingCounter
                        value={958}
                        className="text-[30px] leading-none font-semibold tracking-[-0.03em] text-[var(--ef-ink)]"
                      />
                      <span className="ef-pill-lime rounded-md px-2 py-0.5 text-[12px] font-semibold tabular-nums">
                        +14.8%
                      </span>
                    </div>
                  </div>

                  <span className="rounded-full bg-[var(--ef-island)] px-3 py-1 text-[12px] font-medium text-[var(--ef-ink)] tabular-nums shadow-xs">
                    {hoveredCell !== null
                      ? `Day ${hoveredCell + 1}: ${(HEATMAP_CELLS[hoveredCell] ?? 0) * 14 + 6} entries`
                      : "Hover any day"}
                  </span>
                </div>

                {/* 4 Crisp Mini White Metric Islands */}
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { value: "42s", label: "Median time" },
                    { value: "4.8", label: "Avg rating" },
                    { value: "94%", label: "Finished" },
                    { value: "19", label: "Dupes blocked" },
                  ].map((m) => (
                    <div key={m.label} className="ef-white-island px-3 py-2">
                      <p className="text-[15px] font-semibold text-[var(--ef-ink)] tabular-nums">
                        {m.value}
                      </p>
                      <p className="text-[11px] text-[var(--ef-muted)]">
                        {m.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Vibrant Multi-Shade Activity Heatmap */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[var(--ef-muted)]">
                    Daily response activity
                  </span>
                  <span className="text-[11.5px] text-[var(--ef-faint)]">
                    10 weeks
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
                  {HEATMAP_CELLS.map((level, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onMouseEnter={() => setHoveredCell(idx)}
                      onMouseLeave={() => setHoveredCell(null)}
                      aria-label={`Day ${idx + 1} activity level ${level}`}
                      className={cn(
                        "aspect-square w-full rounded-[6px] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ef-accent)]",
                        HEATMAP_LEVEL_CLASSES[level] ??
                          "bg-[var(--ef-tray-deep)]",
                        idx >= 35 && "hidden sm:block",
                        hoveredCell === idx && "scale-115"
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="px-1 pt-4">
              <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--ef-ink)]">
                Daily pulse &amp; instant exports
              </h3>
              <p className="mt-1 text-[14px] leading-relaxed text-[var(--ef-muted)]">
                Every form gets a live activity matrix, per-question breakdown,
                and spreadsheet-safe CSV or JSON downloads.
              </p>
            </div>
          </div>
        </div>

        {/* BOTTOM FULL-WIDTH SPECIMEN: Verified Responses Data Table + Live Duplicate Guard */}
        <div
          id="fairness"
          className="ef-specimen-frame mt-6 scroll-mt-24 p-4 sm:p-5"
        >
          <div className="ef-soft-tray p-4 sm:p-5">
            {/* Table Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[12.5px] font-medium text-[var(--ef-muted)]">
                  Live submission log
                </p>
                <p className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--ef-ink)] tabular-nums">
                  {rows.length} recent entries
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Filter Pills */}
                <div
                  className="ef-seg"
                  role="group"
                  aria-label="Filter submission log"
                >
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "verified", label: "Verified" },
                      { id: "blocked", label: "Flagged" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={filter === f.id}
                      onClick={() => setFilter(f.id)}
                    >
                      {filter === f.id && (
                        <motion.span
                          layoutId="log-filter-pill"
                          className="ef-seg-pill"
                          transition={SPRING_LIQUID}
                        />
                      )}
                      <span className="relative">{f.label}</span>
                    </button>
                  ))}
                </div>

                {/* Guard Toggle Pill */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={guardOn}
                  onClick={() => setGuardOn((v) => !v)}
                  className="ef-surface-btn inline-flex h-9 rounded-xl px-3 text-[12.5px]"
                >
                  <HugeiconsIcon
                    icon={Shield01Icon}
                    className={cn(
                      "size-4",
                      guardOn
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-[var(--ef-faint)]"
                    )}
                  />
                  <span>Google 1:1</span>
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                      guardOn
                        ? "ef-pill-lime"
                        : "bg-[var(--ef-tray-deep)] text-[var(--ef-muted)]"
                    )}
                  >
                    {guardOn ? "On" : "Off"}
                  </span>
                </button>

                {/* Live Duplicate Simulation Button */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={handleSimulateRepeat}
                  className="ef-glossy-btn inline-flex h-9 rounded-xl px-3.5 text-[12.5px]"
                >
                  <HugeiconsIcon icon={SparklesIcon} className="size-3.5" />
                  <span>Simulate repeat entry</span>
                </motion.button>
              </div>
            </div>

            {/* Clean White Table Island */}
            <div className="ef-white-island mt-4 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[var(--ef-line-soft)] bg-[var(--ef-tray)]/55 text-[12px] font-medium text-[var(--ef-muted)]">
                      <th className="px-4 py-3 font-medium">Respondent</th>
                      <th className="px-4 py-3 font-medium">Track</th>
                      <th className="px-4 py-3 font-medium">Verification</th>
                      <th className="px-4 py-3 text-right font-medium">
                        Recorded
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ef-line-soft)]">
                    <AnimatePresence initial={false}>
                      {visibleRows.map((row) => (
                        <motion.tr
                          key={row.id}
                          layout
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                          className="transition-colors hover-fine:bg-[var(--ef-tray)]/45"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span
                                className={cn(
                                  "grid size-8 shrink-0 place-items-center rounded-full text-[11.5px] font-semibold",
                                  row.avatarClass
                                )}
                              >
                                {row.initials}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-[var(--ef-ink)]">
                                  {row.name}
                                </p>
                                <p className="truncate text-[12px] text-[var(--ef-muted)]">
                                  {row.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ef-border)] bg-[var(--ef-island)] px-2.5 py-1 text-[12px] font-medium text-[var(--ef-ink)]">
                              <span
                                className="size-1.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    row.track === "Engineering"
                                      ? accent.hex
                                      : row.track === "Founders"
                                        ? "#10b981"
                                        : "#a855f7",
                                }}
                              />
                              {row.track}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {row.status === "verified" && (
                              <span className="ef-pill-lime inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-semibold">
                                <HugeiconsIcon
                                  icon={CheckmarkCircle02Icon}
                                  className="size-3.5"
                                />
                                Verified 1:1
                              </span>
                            )}
                            {row.status === "blocked" && (
                              <span className="ef-pill-rose inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-semibold">
                                Duplicate blocked
                              </span>
                            )}
                            {row.status === "unverified" && (
                              <span className="ef-pill-amber inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-semibold">
                                Duplicate allowed (guard off)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right text-[12.5px] text-[var(--ef-muted)] tabular-nums">
                            {row.when}
                          </td>
                        </motion.tr>
                      ))}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-4">
            <div>
              <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--ef-ink)]">
                One Google account, one fair response
              </h3>
              <p className="mt-0.5 text-[14px] text-[var(--ef-muted)]">
                Enforced directly inside Cloudflare D1 — toggle Google 1:1 off
                above and click{" "}
                <strong className="font-medium text-[var(--ef-ink)]">
                  Simulate repeat entry
                </strong>{" "}
                to see the difference.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
