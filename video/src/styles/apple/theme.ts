import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { THEME } from "../../theme";

export type AppleAccentName = "blue" | "purple" | "amber" | "silver";

export interface AppleAccentTokens {
  primary: string;
  glow: string;
  glowOuter: string;
  gradient: string;
  border: string;
}

export const APPLE_ACCENTS: Record<AppleAccentName, AppleAccentTokens> = {
  blue: {
    primary: "#2997FF",
    glow: "rgba(41, 151, 255, 0.28)",
    glowOuter: "rgba(90, 140, 255, 0.10)",
    gradient: "linear-gradient(125deg, #FFFFFF 0%, #9AD0FF 52%, #2997FF 100%)",
    border: "rgba(41, 151, 255, 0.45)",
  },
  purple: {
    primary: "#BF5AF2",
    glow: "rgba(191, 90, 242, 0.26)",
    glowOuter: "rgba(120, 82, 255, 0.10)",
    gradient: "linear-gradient(125deg, #FFFFFF 0%, #E0B3FF 52%, #BF5AF2 100%)",
    border: "rgba(191, 90, 242, 0.45)",
  },
  amber: {
    primary: "#FF9F0A",
    glow: "rgba(255, 159, 10, 0.24)",
    glowOuter: "rgba(255, 105, 50, 0.09)",
    gradient: "linear-gradient(125deg, #FFFFFF 0%, #FFD699 52%, #FF9F0A 100%)",
    border: "rgba(255, 159, 10, 0.45)",
  },
  silver: {
    primary: "#D2D2D7",
    glow: "rgba(245, 245, 247, 0.18)",
    glowOuter: "rgba(161, 161, 166, 0.07)",
    gradient: "linear-gradient(125deg, #FFFFFF 0%, #D2D2D7 55%, #86868B 100%)",
    border: "rgba(255, 255, 255, 0.26)",
  },
};

export const APPLE_TOKENS = {
  dark: {
    bg: "#000000",
    bgDeep: "#07070A",
    text: "#F5F5F7",
    textMuted: "#86868B",
    textSubtle: "#A1A1A6",
    glassFill: "linear-gradient(165deg, rgba(255,255,255,0.095) 0%, rgba(255,255,255,0.025) 100%)",
    glassFillElevated: "linear-gradient(165deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 100%)",
    glassBorder: "rgba(255, 255, 255, 0.14)",
    glassTopRim: "rgba(255, 255, 255, 0.28)",
    hairline: "rgba(255, 255, 255, 0.12)",
    shadow: "0 36px 90px rgba(0, 0, 0, 0.72), 0 8px 24px rgba(0, 0, 0, 0.45)",
  },
  light: {
    bg: "#F5F5F7",
    bgDeep: "#E8E8ED",
    text: "#1D1D1F",
    textMuted: "#6E6E73",
    textSubtle: "#515154",
    glassFill: "linear-gradient(165deg, rgba(255,255,255,0.96) 0%, rgba(248,248,250,0.82) 100%)",
    glassFillElevated: "linear-gradient(165deg, #FFFFFF 0%, rgba(250,250,252,0.92) 100%)",
    glassBorder: "rgba(29, 29, 31, 0.12)",
    glassTopRim: "rgba(255, 255, 255, 0.95)",
    hairline: "rgba(29, 29, 31, 0.14)",
    shadow: "0 28px 70px rgba(0, 0, 0, 0.11), 0 6px 18px rgba(0, 0, 0, 0.06)",
  },
  safeBox: THEME.safeBox,
} as const;

let cachedAppleFonts: { display: string; mono: string } | null = null;

export function loadAppleFonts(): { display: string; mono: string } {
  if (!cachedAppleFonts) {
    const inter = loadInter("normal", { weights: ["400", "500", "600", "700", "800"], subsets: ["latin"] });
    const mono = loadJetBrainsMono("normal", { weights: ["500", "600"], subsets: ["latin"] });
    cachedAppleFonts = { display: inter.fontFamily, mono: mono.fontFamily };
  }
  return cachedAppleFonts;
}

export function resolveAppleAccent(name?: string | null): AppleAccentTokens {
  if (name && name in APPLE_ACCENTS) {
    return APPLE_ACCENTS[name as AppleAccentName];
  }
  return APPLE_ACCENTS.blue;
}
