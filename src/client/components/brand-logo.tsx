import { cn } from "@/client/lib/utils";

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
  inverted?: boolean;
}

export function BrandLogo({
  compact = false,
  className,
  inverted = false,
}: BrandLogoProps) {
  return (
    <div
      className={cn("inline-flex items-center gap-2.5 select-none", className)}
    >
      <div
        className={cn(
          "flex size-8 items-center justify-center rounded-[10px] shadow-xs",
          inverted
            ? "bg-white text-[#5b21b6]"
            : "studio-glossy-pill"
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="size-4"
          stroke="currentColor"
          strokeWidth="2.35"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 7h14" />
          <path d="M5 12h9" />
          <path d="M5 17h12" />
          <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
        </svg>
      </div>
      {!compact && (
        <span
          className={cn(
            "text-base font-semibold tracking-tight",
            inverted ? "text-white" : "text-foreground"
          )}
        >
          EdgeForm
        </span>
      )}
    </div>
  );
}
