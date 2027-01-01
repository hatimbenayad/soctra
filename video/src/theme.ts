export type ThemeMode =
  | "default"
  | "style2"
  | "mode5"
  | "desk"
  | "mode6"
  | "visual"
  | "nanobanana"
  | "mode7"
  | "creator"
  | "mode8"
  | "voice_studio";
export type ThemePalette = Palette;

export type Palette = {
  bg: string;
  bgAlt: string;
  spot: string;
  spot2: string;
  vignette: string;
  grain: number;
  surface: string;
  surfaceBorder: string;
  shadow: string;
  text: string;
  textMuted: string;
  accent: string;
  accentInk: string;
  accent2: string;
  highlight: string;
  good: string;
  bad: string;
  fonts: { display: string; mono: string };
  invert?: { bg: string; text: string; accent: string; accentInk: string };
};

export const THEME = {
  width: 1080,
  height: 1920,
  fps: 30,
  safeBox: {
    left: 64,
    right: 148, // x: 64..932 -> 868px wide
    width: 868,
    top: 140,
    bottom: 610, // y: 140..1310 -> 1170px tall
    height: 1170,
    captionBottom: 400,
  },
  typeScale: {
    hero: 220,
    h1: 150,
    h2: 96,
    body: 60,
    label: 38,
  },
  motion: {
    cameraPushIn: 0.04,
    cameraDriftPx: 10,
  },
  radius: 24,
  fonts: {
    sans: "Inter, system-ui, sans-serif",
    mono: "JetBrains Mono, monospace",
  },
} as const;
