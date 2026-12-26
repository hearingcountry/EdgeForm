import * as React from "react";
import { motion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Calendar03Icon,
  Comment01Icon,
  File01Icon,
} from "@hugeicons/core-free-icons";
import type { FormSummary, StarterTemplate } from "@/shared/types";
import { cn } from "@/client/lib/utils";
import { SPRING_SNAPPY } from "@/client/components/motion/micro-primitives";

const QUICK_STARTERS: Array<{
  id: StarterTemplate;
  title: string;
  subtitle: string;
  badge: string;
  badgeClass: string;
  iconBg: string;
  iconColor: string;
  icon: typeof File01Icon;
}> = [
  {
    id: "event_registration",
    title: "Event RSVP",
    subtitle: "One verified entry per person",
    badge: "Popular",
    badgeClass: "studio-pill-lime",
    iconBg: "bg-[#f3ecff] dark:bg-violet-500/18",
    iconColor: "text-[#7c3aed] dark:text-violet-400",
    icon: Calendar03Icon,
  },
  {
    id: "customer_feedback",
    title: "Product Feedback",
    subtitle: "Rating scale and choices",
    badge: "Charts",
    badgeClass:
      "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300",
    iconBg: "bg-[#e6f5fe] dark:bg-sky-500/18",
    iconColor: "text-[#0284c7] dark:text-sky-400",
    icon: Comment01Icon,
  },
  {
    id: "blank",
    title: "Blank Form",
    subtitle: "Start clean from scratch",
    badge: "Flexible",
    badgeClass: "bg-[var(--studio-tray-deep)] text-muted-foreground",
    iconBg: "bg-[#e6fbf3] dark:bg-emerald-500/18",
    iconColor: "text-[#059669] dark:text-emerald-400",
    icon: File01Icon,
  },
];

interface DayBucket {
  key: string;
  label: string;
  level: 0 | 1 | 2 | 3 | 4;
  count: number;
}

function buildRecentActivity(days: Array<{ date: string; count: number }>): DayBucket[] {
  return days.map(({ date, count }) => ({
    key: date,
    label: date,
    count,
    level: count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4,
  }));
}

/* Vibrant lavender to electric-violet activity ramp (alive on light & dark trays) */
const LEVEL_STYLES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-[var(--studio-tray-deep)]",
  1: "bg-[#ede9fe] dark:bg-violet-950/90",
  2: "bg-[#c4b5fd] dark:bg-violet-700/80",
  3: "bg-[#9366f9] dark:bg-violet-500/85",
  4: "bg-[#7c3aed] dark:bg-violet-400",
};

/**
 * WorkspacePulseCard — luminous nested-tray 28-day activity heatmap with live readout & mini stat islands.
 */
export function WorkspacePulseCard({ forms, dailySubmissions }: { forms: FormSummary[]; dailySubmissions: Array<{ date: string; count: number }> }) {
  const [days, setDays] = React.useState(7);
  const buckets = React.useMemo(() => buildRecentActivity(dailySubmissions.slice(-days)), [dailySubmissions, days]);
  const [hovered, setHovered] = React.useState<DayBucket | null>(null);

  const activeDays = buckets.filter((b) => b.level > 0).length;
  const liveForms = forms.filter((f) => f.status === "published").length;
  const totalSubmissions = forms.reduce((acc, f) => acc + f.submissionCount, 0);

  return (
    <div className="studio-frame p-3">
      <div className="studio-tray p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full rounded-full bg-[#84cc16] opacity-70 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2 rounded-full bg-[#84cc16]" />
              </span>
              <h2 className="text-[14px] font-semibold tracking-tight text-foreground">
                Workspace pulse
              </h2>
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {hovered
                ? `${hovered.label}: ${hovered.count} ${hovered.count === 1 ? "response" : "responses"}`
                : `${activeDays} ${activeDays === 1 ? "day" : "days"} with responses over the last ${days} days (UTC)`}
            </p>
          </div>

          <select aria-label="Response trend period" value={days} onChange={(event) => setDays(Number(event.target.value))} className="rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground">
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
          </select>
        </div>

        {/* Crisp white island holding the vibrant heatmap */}
        <div className="studio-island mt-3.5 p-3.5">
          <div
            className="grid grid-cols-7 gap-1.5"
            role="list"
            aria-label={`${days}-day response activity`}
          >
            {buckets.map((day) => (
              <motion.button
                key={day.key}
                type="button"
                whileHover={{ scale: 1.14 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: "spring", stiffness: 520, damping: 26 }}
                onMouseEnter={() => setHovered(day)}
                onFocus={() => setHovered(day)}
                onMouseLeave={() => setHovered(null)}
                onBlur={() => setHovered(null)}
                aria-label={`${day.label}: ${day.count} responses (UTC)`}
                className={cn(
                  "aspect-square w-full rounded-[7px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  LEVEL_STYLES[day.level]
                )}
              />
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
            <span>Responses per day (UTC)</span>
            <div className="flex items-center gap-1">
              <span>Less</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className={cn("size-2.5 rounded-[3px]", LEVEL_STYLES[lvl])}
                />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>

        {/* 2 Crisp White Mini Stat Islands */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div className="studio-island px-3 py-2">
            <span className="text-[11px] font-medium text-muted-foreground">
              Active forms
            </span>
            <p className="mt-0.5 text-[16px] font-semibold text-foreground tabular-nums">
              {liveForms}
            </p>
          </div>
          <div className="studio-island px-3 py-2">
            <span className="text-[11px] font-medium text-muted-foreground">
              Total entries
            </span>
            <p className="mt-0.5 text-[16px] font-semibold text-foreground tabular-nums">
              {totalSubmissions}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * QuickLaunchCard — tactile nested-tray blueprint launcher with crisp white island rows.
 */
export function QuickLaunchCard({
  onQuickCreate,
}: {
  onQuickCreate: (template: StarterTemplate) => void;
}) {
  return (
    <div className="studio-frame p-3">
      <div className="studio-tray p-4">
        <div className="mb-3">
          <h2 className="text-[14px] font-semibold tracking-tight text-foreground">
            Quick launch
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            Start from a working template and customize every field.
          </p>
        </div>

        <div className="space-y-2">
          {QUICK_STARTERS.map((starter) => (
            <motion.button
              key={starter.id}
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.985 }}
              transition={SPRING_SNAPPY}
              onClick={() => onQuickCreate(starter.id)}
              className="studio-island group flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-[box-shadow] duration-150 hover-fine:shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl",
                    starter.iconBg,
                    starter.iconColor
                  )}
                >
                  <HugeiconsIcon icon={starter.icon} className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13px] font-semibold text-foreground">
                      {starter.title}
                    </p>
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                        starter.badgeClass
                      )}
                    >
                      {starter.badge}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                    {starter.subtitle}
                  </p>
                </div>
              </div>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
              />
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
