import { loadFont as loadArchivo } from "@remotion/google-fonts/Archivo";
import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadFiraCode } from "@remotion/google-fonts/FiraCode";
import { loadFont as loadPlexMono } from "@remotion/google-fonts/IBMPlexMono";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadSora } from "@remotion/google-fonts/Sora";

export type ThemeMode =
  | "default"
  | "swiss"
  | "paper"
  | "ember"
  | "style2"
  | "apple"
  | "mode5"
  | "desk"
  | "mode6"
  | "visual"
  | "nanobanana"
  | "mode7"
  | "creator"
  | "mode8"
  | "voice_studio"
  | "dark"
  | "light";
export type CanonicalTheme = "swiss" | "paper" | "ember";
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

const FONT_LOADERS: Record<CanonicalTheme, () => { display: string; mono: string }> = {
  swiss: () => {
    const d = loadArchivo("normal", { weights: ["800", "900"], subsets: ["latin"] });
    const m = loadPlexMono("normal", { weights: ["500", "600"], subsets: ["latin"] });
    return { display: d.fontFamily, mono: m.fontFamily };
  },
  paper: () => {
    const d = loadBricolage("normal", { weights: ["800"], subsets: ["latin"] });
    const m = loadJetBrainsMono("normal", { weights: ["600"], subsets: ["latin"] });
    return { display: d.fontFamily, mono: m.fontFamily };
  },
  ember: () => {
    const d = loadSora("normal", { weights: ["800"], subsets: ["latin"] });
    const m = loadFiraCode("normal", { weights: ["500", "600"], subsets: ["latin"] });
    return { display: d.fontFamily, mono: m.fontFamily };
  },
};

export const SWISS_BASE: Omit<Palette, "fonts"> = {
  bg: "#0A0A0A",
  bgAlt: "#111111",
  spot: "rgba(212,255,58,0.10)",
  spot2: "rgba(255,255,255,0.05)",
  vignette: "rgba(0,0,0,0.55)",
  grain: 0.08,
  surface: "#161616",
  surfaceBorder: "rgba(255,255,255,0.16)",
  shadow: "0 30px 60px rgba(0,0,0,0.5)",
  text: "#F4F4F0",
  textMuted: "#A5A5A0",
  accent: "#D4FF3A",
  accentInk: "#0A0A0A",
  accent2: "#FF4D2E",
  highlight: "#D4FF3A",
  good: "#5BE584",
  bad: "#FF4D2E",
  invert: { bg: "#F4F4F0", text: "#0A0A0A", accent: "#FF4D2E", accentInk: "#FFFFFF" },
};

export const PAPER_BASE: Omit<Palette, "fonts"> = {
  bg: "#F2EDE4",
  bgAlt: "#E8E1D4",
  spot: "rgba(255,250,240,0.90)",
  spot2: "rgba(232,69,44,0.06)",
  vignette: "rgba(60,40,20,0.18)",
  grain: 0.1,
  surface: "#FBF8F2",
  surfaceBorder: "#14110F",
  shadow: "8px 8px 0 #14110F",
  text: "#14110F",
  textMuted: "#5B544B",
  accent: "#E8452C",
  accentInk: "#14110F",
  accent2: "#2B3A67",
  highlight: "#FFD84D",
  good: "#2F7D4F",
  bad: "#C2331F",
};

export const EMBER_BASE: Omit<Palette, "fonts"> = {
  bg: "#0B0908",
  bgAlt: "#141010",
  spot: "rgba(255,106,43,0.28)",
  spot2: "rgba(77,240,181,0.14)",
  vignette: "rgba(0,0,0,0.60)",
  grain: 0.07,
  surface: "linear-gradient(160deg, rgba(255,255,255,0.09), rgba(255,255,255,0.03))",
  surfaceBorder: "rgba(255,255,255,0.14)",
  shadow: "0 40px 80px rgba(0,0,0,0.55)",
  text: "#F6F1EA",
  textMuted: "rgba(246,241,234,0.68)",
  accent: "#FF6A2B",
  accentInk: "#1A0C05",
  accent2: "#4DF0B5",
  highlight: "#FF6A2B",
  good: "#4DF0B5",
  bad: "#FF5C5C",
};

const BASES: Record<CanonicalTheme, Omit<Palette, "fonts">> = {
  swiss: SWISS_BASE,
  paper: PAPER_BASE,
  ember: EMBER_BASE,
};

const CACHE: Partial<Record<CanonicalTheme, Palette>> = {};

export function resolveThemeMode(mode: ThemeMode): CanonicalTheme {
  if (mode === "dark") return "swiss";
  if (mode === "light") return "paper";
  if (mode in BASES) return mode as CanonicalTheme;
  return "swiss";
}

/** Load only the active palette's fonts and return the full Palette object. */
export function getPalette(mode: ThemeMode, invertScene = false): Palette {
  const key = resolveThemeMode(mode);
  if (!CACHE[key]) {
    const fonts = FONT_LOADERS[key]();
    CACHE[key] = { ...BASES[key], fonts };
  }
  const base = CACHE[key]!;
  if (invertScene && base.invert) {
    return {
      ...base,
      bg: base.invert.bg,
      text: base.invert.text,
      accent: base.invert.accent,
      accentInk: base.invert.accentInk,
      highlight: base.invert.accent,
      textMuted: "rgba(10,10,10,0.65)",
      spot: "rgba(255,77,46,0.10)",
      spot2: "rgba(10,10,10,0.04)",
      vignette: "rgba(0,0,0,0.14)",
    };
  }
  return base;
}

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
