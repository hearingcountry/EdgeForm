import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/client/lib/utils";

const iconBadgeVariants = cva(
  "inline-flex shrink-0 items-center justify-center select-none",
  {
    variants: {
      tone: {
        blue: "bg-gradient-to-b from-blue-500/18 to-blue-600/10 text-blue-700 ring-1 ring-inset ring-blue-600/20 dark:from-blue-400/20 dark:to-blue-500/10 dark:text-blue-300 dark:ring-blue-400/25",
        violet:
          "bg-gradient-to-b from-violet-500/18 to-violet-600/10 text-violet-700 ring-1 ring-inset ring-violet-600/20 dark:from-violet-400/20 dark:to-violet-500/10 dark:text-violet-300 dark:ring-violet-400/25",
        amber:
          "bg-gradient-to-b from-amber-500/18 to-amber-600/10 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:from-amber-400/20 dark:to-amber-500/10 dark:text-amber-300 dark:ring-amber-400/25",
        emerald:
          "bg-gradient-to-b from-emerald-500/18 to-emerald-600/10 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:from-emerald-400/20 dark:to-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/25",
        rose: "bg-gradient-to-b from-rose-500/18 to-rose-600/10 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:from-rose-400/20 dark:to-rose-500/10 dark:text-rose-300 dark:ring-rose-400/25",
        neutral: "border border-border bg-muted/60 text-muted-foreground",
      },
      size: {
        sm: "size-8 rounded-lg",
        md: "size-10 rounded-xl",
        lg: "size-11 rounded-xl",
      },
    },
    defaultVariants: {
      tone: "violet",
      size: "md",
    },
  }
);

export interface IconBadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof iconBadgeVariants> {}

export function IconBadge({ className, tone, size, ...props }: IconBadgeProps) {
  return (
    <div
      className={cn(iconBadgeVariants({ tone, size }), className)}
      {...props}
    />
  );
}
