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
  warning: string;
  glow: string;
  glowStrong: string;
  gridLine: string;
  captionBg: string;
  captionText: string;
  captionActive: string;
}

export const PALETTES: Record<ThemeMode, ThemePalette> = {
  dark: {
    bg: "#070910",
    panelBg: "#111827",
    panelBorder: "#25324B",
    codeBg: "#0B111E",
    textPrimary: "#F8FAFC",
    textSecondary: "#9AA8BE",
    accent: "#38BDF8",
    accent2: "#A855F7",
    accentText: "#050A14",
    success: "#34D399",
    warning: "#F59E0B",
    glow: "rgba(56, 189, 248, 0.22)",
    glowStrong: "rgba(56, 189, 248, 0.60)",
    gridLine: "rgba(148, 163, 184, 0.11)",
    captionBg: "rgba(7, 9, 16, 0.88)",
    captionText: "#E2E8F0",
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
    warning: "#D97706",
    glow: "rgba(2, 132, 199, 0.18)",
    glowStrong: "rgba(2, 132, 199, 0.45)",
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
    top: 120,
    bottom: 610, // Clears even 2-line captions cleanly above bottom 20%
    left: 64,
    right: 148, // Keeps clear of TikTok right-edge action icons
    captionBottom: 400,
  },
  motion: {
    cameraPushIn: 0.055,
    cameraDriftPx: 14,
  },
  radius: 30,
} as const;
