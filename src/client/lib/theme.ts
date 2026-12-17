import type { FontPairing, FormTheme } from "@/shared/schemas/form.schema";

export interface ThemePreset {
  id: string;
  name: string;
  theme: Partial<FormTheme>;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "obsidian",
    name: "Minimal Ink",
    theme: {
      primaryColor: "#18181b",
      backgroundColor: "#ffffff",
      surfaceColor: "#f4f4f5",
      textColor: "#09090b",
      fontPairing: "modern",
    },
  },
  {
    id: "cobalt",
    name: "Cobalt Studio",
    theme: {
      primaryColor: "#2563eb",
      backgroundColor: "#ffffff",
      surfaceColor: "#f8fafc",
      textColor: "#0f172a",
      fontPairing: "geometric",
    },
  },
  {
    id: "botanical",
    name: "Editorial Sage",
    theme: {
      primaryColor: "#0f766e",
      backgroundColor: "#fafaf9",
      surfaceColor: "#f5f5f4",
      textColor: "#1c1917",
      fontPairing: "editorial",
    },
  },
  {
    id: "midnight",
    name: "Midnight Slate",
    theme: {
      primaryColor: "#e4e4e7",
      backgroundColor: "#09090b",
      surfaceColor: "#18181b",
      textColor: "#fafafa",
      fontPairing: "technical",
    },
  },
  {
    id: "terracotta",
    name: "Warm Paper",
    theme: {
      primaryColor: "#c2410c",
      backgroundColor: "#fffbf7",
      surfaceColor: "#fef3e7",
      textColor: "#292524",
      fontPairing: "editorial",
    },
  },
];

export const FONT_PAIRING_META: Record<
  FontPairing,
  { label: string; headingFont: string; bodyFont: string; description: string }
> = {
  modern: {
    label: "Modern Sans",
    headingFont: '"Inter", ui-sans-serif, system-ui, sans-serif',
    bodyFont: '"Inter", ui-sans-serif, system-ui, sans-serif',
    description: "Clean neutral sans for universal clarity",
  },
  geometric: {
    label: "Geometric Studio",
    headingFont: '"Plus Jakarta Sans", "Inter", ui-sans-serif, sans-serif',
    bodyFont: '"Inter", ui-sans-serif, system-ui, sans-serif',
    description: "Friendly product-led headings with crisp body",
  },
  editorial: {
    label: "Editorial Serif",
    headingFont: '"Instrument Serif", Georgia, Cambria, serif',
    bodyFont: '"Inter", ui-sans-serif, system-ui, sans-serif',
    description: "Refined serif titles paired with clean body text",
  },
  technical: {
    label: "Technical Mono",
    headingFont: '"Plus Jakarta Sans", "Inter", ui-sans-serif, sans-serif',
    bodyFont: '"JetBrains Mono", ui-monospace, monospace',
    description: "Developer-friendly aesthetic with crisp monospace",
  },
};

/**
 * Computes WCAG-appropriate contrasting foreground text color (`#ffffff` or `#09090b`)
 * for any user-selected primary button hex color.
 */
export function getContrastForeground(hexColor: string): string {
  const clean = hexColor.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (full.length !== 6) return "#ffffff";
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.58 ? "#09090b" : "#ffffff";
}

export function getBorderRadiusPx(style: FormTheme["borderRadius"]): string {
  switch (style) {
    case "sharp":
      return "4px";
    case "pill":
      return "20px";
    case "rounded":
    default:
      return "10px";
  }
}

export function buildThemeStyleVars(theme: FormTheme): React.CSSProperties {
  const font = FONT_PAIRING_META[theme.fontPairing] ?? FONT_PAIRING_META.modern;
  const primaryFg = getContrastForeground(theme.primaryColor);
  return {
    "--form-primary": theme.primaryColor,
    "--form-primary-fg": primaryFg,
    "--form-bg": theme.backgroundColor,
    "--form-surface": theme.surfaceColor,
    "--form-text": theme.textColor,
    "--form-heading-font": font.headingFont,
    "--form-body-font": font.bodyFont,
    "--form-radius": getBorderRadiusPx(theme.borderRadius),
  } as React.CSSProperties;
}
