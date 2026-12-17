export type ThemeMode = "dark" | "light";

export interface ThemePalette {
  bg: string;
  panelBg: string;
  panelBorder: string;
  codeBg: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accent2: string;
  accentText: string;
  success: string;
  glow: string;
  glowStrong: string;
  gridLine: string;
  captionBg: string;
  captionText: string;
  captionActive: string;
}

export const PALETTES: Record<ThemeMode, ThemePalette> = {
  dark: {
    bg: "#080B12",
    panelBg: "#121927",
    panelBorder: "#26334A",
    codeBg: "#0C121C",
    textPrimary: "#F8FAFC",
    textSecondary: "#9AA8BE",
    accent: "#38BDF8",
    accent2: "#A78BFA",
    accentText: "#06101A",
    success: "#34D399",
    glow: "rgba(56, 189, 248, 0.20)",
    glowStrong: "rgba(56, 189, 248, 0.55)",
    gridLine: "rgba(148, 163, 184, 0.10)",
    captionBg: "rgba(8, 11, 18, 0.86)",
    captionText: "#CBD5E1",
    captionActive: "#38BDF8",
  },
  light: {
    bg: "#F4F7FB",
    panelBg: "#FFFFFF",
    panelBorder: "#DCE4EF",
    codeBg: "#EEF3F9",
    textPrimary: "#0F172A",
    textSecondary: "#52617A",
    accent: "#0284C7",
    accent2: "#7C3AED",
    accentText: "#FFFFFF",
    success: "#059669",
    glow: "rgba(2, 132, 199, 0.16)",
    glowStrong: "rgba(2, 132, 199, 0.40)",
    gridLine: "rgba(71, 85, 105, 0.10)",
    captionBg: "rgba(255, 255, 255, 0.92)",
    captionText: "#334155",
    captionActive: "#0284C7",
  },
};

export const THEME = {
  width: 1080,
  height: 1920,
  fps: 30,
  fonts: {
    sans: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
    mono: "JetBrains Mono, Consolas, Menlo, monospace",
  },
  safeZone: {
    top: 160,
    bottom: 420, // leaves room for TikTok caption/UI overlay at bottom
    horizontal: 72,
  },
  radius: 28,
} as const;
