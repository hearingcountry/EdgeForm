import * as React from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useSpring,
  type Transition,
} from "motion/react";
import { cn } from "@/client/lib/utils";

export const SPRING_LIQUID: Transition = {
  type: "spring",
  stiffness: 440,
  damping: 34,
  mass: 0.72,
};

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 500,
  damping: 36,
  mass: 0.65,
};

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 300,
  damping: 28,
  mass: 0.85,
};

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

/**
 * Shared-element spring sliding tab pill (web-tracker / Ovio Liquid Tabs inspired).
 */
export function LiquidPill({
  layoutId,
  className,
}: {
  layoutId: string;
  className?: string;
}) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={SPRING_LIQUID}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 rounded-lg bg-card shadow-xs ring-1 ring-border/75",
        className
      )}
    />
  );
}

/**
 * Crisp crossfade + vertical micro-shift container for tab panels & preview canvases.
 */
export function PanelSwap({
  motionKey,
  children,
  className,
}: {
  motionKey: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={motionKey}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Scroll-triggered subtle reveal surface with optional tactile hover lift.
 */
export function RevealCard({
  children,
  className,
  delay = 0,
  interactive = false,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  interactive?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.36, delay, ease: EASE_OUT_EXPO }}
      whileHover={interactive ? { y: -2 } : undefined}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * GPU-accelerated horizontal scaleX spring bar.
 */
export function AnimatedBar({
  pct,
  className,
  delay = 0,
}: {
  pct: number;
  className?: string;
  delay?: number;
}) {
  const clamped = Math.max(0, Math.min(100, pct)) / 100;
  return (
    <motion.div
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: clamped }}
      animate={{ scaleX: clamped }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ ...SPRING_GENTLE, delay }}
      style={{ transformOrigin: "0% 50%" }}
      className={cn("h-full w-full rounded-full", className)}
    />
  );
}

/**
 * RollingCounter — smooth spring-interpolated numeric readout with tabular-nums.
 */
export function RollingCounter({
  value,
  decimals = 0,
  className,
}: {
  value: number;
  decimals?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const spring = useSpring(prefersReduced ? value : 0, {
    stiffness: 140,
    damping: 22,
    mass: 0.7,
  });
  const [display, setDisplay] = React.useState(
    prefersReduced ? value.toFixed(decimals) : (0).toFixed(decimals)
  );

  React.useEffect(() => {
    if (prefersReduced) {
      setDisplay(value.toFixed(decimals));
      return;
    }
    spring.set(value);
  }, [value, decimals, prefersReduced, spring]);

  React.useEffect(() => {
    if (prefersReduced) return;
    return spring.on("change", (latest) => {
      const clamped = Number.isFinite(latest) ? Math.max(0, latest) : 0;
      setDisplay(clamped.toFixed(decimals));
    });
  }, [spring, decimals, prefersReduced]);

  return <span className={cn("tabular-nums", className)}>{display}</span>;
}

export interface LiquidTabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  dotColor?: string;
}

/**
 * LiquidTabs — fluid spring-pill tab switcher with live counts.
 */
export function LiquidTabs<T extends string>({
  options,
  value,
  onValueChange,
  layoutGroupId,
  className,
}: {
  options: Array<LiquidTabOption<T>>;
  value: T;
  onValueChange: (next: T) => void;
  layoutGroupId: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex h-9 flex-wrap items-center gap-0.5 rounded-xl border border-border bg-muted/65 p-1",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(opt.value)}
            className={cn(
              "relative inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]",
              active
                ? "text-foreground"
                : "text-muted-foreground hover-fine:text-foreground"
            )}
          >
            {active && <LiquidPill layoutId={layoutGroupId} />}
            {opt.dotColor && (
              <span
                className="relative z-10 size-1.5 rounded-full"
                style={{ backgroundColor: opt.dotColor }}
              />
            )}
            <span className="relative z-10">{opt.label}</span>
            {typeof opt.count === "number" && (
              <span
                className={cn(
                  "relative z-10 rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors duration-150",
                  active
                    ? "bg-primary/12 text-primary"
                    : "bg-foreground/6 text-muted-foreground"
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * MorphCopyButton — smoothly morphs from copy icon to self-drawing SVG checkmark.
 */
export function MorphCopyButton({
  text,
  label,
  copiedLabel = "Copied",
  onCopied,
  className,
  iconOnly = false,
  ariaLabel = "Copy to clipboard",
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  onCopied?: () => void;
  className?: string;
  iconOnly?: boolean;
  ariaLabel?: string;
}) {
  const [copied, setCopied] = React.useState(false);

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopied?.();
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      transition={SPRING_SNAPPY}
      onClick={handleClick}
      aria-label={copied ? copiedLabel : ariaLabel}
      title={copied ? copiedLabel : ariaLabel}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-[background-color,border-color,color] duration-150",
        copied
          ? "border-primary/40 bg-primary/10 text-primary"
          : "border-border bg-background text-muted-foreground hover-fine:border-primary/35 hover-fine:text-foreground",
        iconOnly ? "size-7" : "h-8 px-3",
        className
      )}
    >
      <span className="relative flex size-3.5 items-center justify-center">
        {copied ? (
          <svg
            viewBox="0 0 16 16"
            fill="none"
            className="size-3.5"
            aria-hidden="true"
          >
            <motion.path
              d="M3.25 8.5L6.5 11.75L12.75 4.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
            />
          </svg>
        ) : (
          <svg
            viewBox="0 0 16 16"
            fill="none"
            className="size-3.5"
            aria-hidden="true"
          >
            <rect
              x="5.5"
              y="5.5"
              width="7.5"
              height="7.5"
              rx="1.5"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M10.5 3.5H4.25C3.56 3.5 3 4.06 3 4.75V10.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        )}
      </span>
      {!iconOnly && (
        <span className="whitespace-nowrap">
          {copied ? copiedLabel : (label ?? "Copy")}
        </span>
      )}
    </motion.button>
  );
}

/**
 * DotMatrixSparkline — compact halftone dot-column sparkline.
 */
export function DotMatrixSparkline({
  values,
  rows = 5,
  color = "var(--primary)",
  className,
}: {
  values: number[];
  rows?: number;
  color?: string;
  className?: string;
}) {
  const max = Math.max(1, ...values);

  return (
    <div
      aria-hidden="true"
      className={cn("inline-flex items-end gap-[3px]", className)}
    >
      {values.map((val, colIdx) => {
        const litCount =
          val <= 0 ? 0 : Math.max(1, Math.round((val / max) * rows));
        const isLatest = colIdx === values.length - 1;
        return (
          <div key={colIdx} className="flex flex-col-reverse gap-[2.5px]">
            {Array.from({ length: rows }, (_, rowIdx) => {
              const active = rowIdx < litCount;
              return (
                <span
                  key={rowIdx}
                  className="block size-[4px] rounded-[1.5px] transition-opacity duration-200"
                  style={{
                    backgroundColor: active ? color : "currentColor",
                    opacity: active
                      ? isLatest
                        ? 1
                        : 0.45 + (rowIdx / rows) * 0.45
                      : 0.1,
                  }}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
