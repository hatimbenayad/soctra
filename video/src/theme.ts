export type ThemeMode = "dark" | "light";

export interface ThemePalette {
  bg: string;
  panelBg: string;
  panelBorder: string;
  codeBg: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentText: string;
  captionBg: string;
  captionText: string;
  captionActive: string;
}

export const PALETTES: Record<ThemeMode, ThemePalette> = {
  dark: {
    bg: "#0B0E14",
    panelBg: "#141A24",
    panelBorder: "#243044",
    codeBg: "#0F141C",
    textPrimary: "#F8FAFC",
    textSecondary: "#94A3B8",
    accent: "#38BDF8",
    accentText: "#0B0E14",
    captionBg: "rgba(11, 14, 20, 0.84)",
    captionText: "#CBD5E1",
    captionActive: "#38BDF8",
  },
  light: {
    bg: "#F8FAFC",
    panelBg: "#FFFFFF",
    panelBorder: "#E2E8F0",
    codeBg: "#F1F5F9",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
    accent: "#0284C7",
    accentText: "#FFFFFF",
    captionBg: "rgba(255, 255, 255, 0.90)",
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
  radius: 24,
} as const;
