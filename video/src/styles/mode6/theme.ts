import { loadFont as loadInstrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { Easing, interpolate, spring } from "remotion";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

export type VisualAccentName = "electric" | "coral" | "emerald" | "gold" | "violet";

export interface VisualAccentTokens {
  primary: string;
  secondary: string;
  glow: string;
  soft: string;
  inkOnAccent: string;
}

export const VISUAL_ACCENTS: Record<VisualAccentName, VisualAccentTokens> = {
  electric: {
    primary: "#38BDF8",
    secondary: "#818CF8",
    glow: "rgba(56, 189, 248, 0.30)",
    soft: "rgba(56, 189, 248, 0.14)",
    inkOnAccent: "#06101D",
  },
  coral: {
    primary: "#FF6B4A",
    secondary: "#FFB84D",
    glow: "rgba(255, 107, 74, 0.30)",
    soft: "rgba(255, 107, 74, 0.14)",
    inkOnAccent: "#FFFFFF",
  },
  emerald: {
    primary: "#34D399",
    secondary: "#38BDF8",
    glow: "rgba(52, 211, 153, 0.28)",
    soft: "rgba(52, 211, 153, 0.14)",
    inkOnAccent: "#052014",
  },
  gold: {
    primary: "#FBBF24",
    secondary: "#FB7185",
    glow: "rgba(251, 191, 36, 0.28)",
    soft: "rgba(251, 191, 36, 0.14)",
    inkOnAccent: "#181002",
  },
  violet: {
    primary: "#C084FC",
    secondary: "#60A5FA",
    glow: "rgba(192, 132, 252, 0.30)",
    soft: "rgba(192, 132, 252, 0.14)",
    inkOnAccent: "#12061E",
  },
};

export const VISUAL_THEME = {
  dark: {
    bg: "#080A12",
    bgAlt: "#101424",
    surface: "rgba(18, 22, 36, 0.88)",
    surfaceBorder: "rgba(255, 255, 255, 0.14)",
    text: "#F8FAFC",
    textMuted: "#94A3B8",
    gridLine: "rgba(255, 255, 255, 0.04)",
  },
  light: {
    bg: "#F6F2E8",
    bgAlt: "#EAE3D3",
    surface: "rgba(255, 255, 255, 0.92)",
    surfaceBorder: "rgba(20, 18, 15, 0.14)",
    text: "#121318",
    textMuted: "#5B5E68",
    gridLine: "rgba(20, 18, 15, 0.045)",
  },
  // TikTok iPhone 14 Pro & Android Oppo A78 safe zone (reserve y=1430..1640 cleanly for captions)
  safeBox: {
    top: 255,
    left: 72,
    right: 148,
    bottom: 495,
  },
} as const;

let cachedVisualFonts: { sans: string; serif: string; mono: string } | null = null;

export function loadVisualFonts(): { sans: string; serif: string; mono: string } {
  if (!cachedVisualFonts) {
    const inter = loadInter("normal", { weights: ["500", "600", "700", "800", "900"], subsets: ["latin"] });
    const serif = loadInstrumentSerif("italic", { weights: ["400"], subsets: ["latin"] });
    const mono = loadJetBrainsMono("normal", { weights: ["500", "600", "700"], subsets: ["latin"] });
    cachedVisualFonts = {
      sans: inter.fontFamily,
      serif: serif.fontFamily,
      mono: mono.fontFamily,
    };
  }
  return cachedVisualFonts;
}

export function resolveVisualAccent(name?: string | null, sceneIndex = 0): VisualAccentTokens {
  if (name && name in VISUAL_ACCENTS) {
    return VISUAL_ACCENTS[name as VisualAccentName];
  }
  const order: VisualAccentName[] = ["electric", "coral", "emerald", "gold", "violet"];
  return VISUAL_ACCENTS[order[sceneIndex % order.length]];
}

export function visualSpring(frame: number, fps: number, delay = 0, stiffness = 190, damping = 20): number {
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping, stiffness, mass: 0.92 },
  });
}

export function visualReveal(frame: number, fps: number, delay = 0) {
  const p = visualSpring(frame, fps, delay, 185, 22);
  return {
    opacity: interpolate(p, [0, 0.35], [0, 1], CLAMP),
    y: interpolate(p, [0, 1], [34, 0], CLAMP),
    scale: interpolate(p, [0, 1], [0.92, 1], CLAMP),
    progress: p,
  };
}

export function visualKenBurns(frame: number, durationInFrames: number, zoomTo = 1.07) {
  return interpolate(frame, [0, Math.max(1, durationInFrames)], [1, zoomTo], {
    ...CLAMP,
    easing: Easing.out(Easing.quad),
  });
}
