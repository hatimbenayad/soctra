import { loadFont as loadPlexMono } from "@remotion/google-fonts/IBMPlexMono";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import type { Palette } from "../../theme";

export const STYLE2 = {
  colors: {
    bg: "#FAF8F5",          // Warm gallery off-white
    surface: "#FFFFFF",     // Crisp pure-white sheet / mockup surface
    surfaceAlt: "#F2EFE9",  // Soft warm stone tint
    ink: "#0D0D0D",         // Crisp editorial black
    muted: "#6E6A64",       // Warm muted grey secondary copy
    coral: "#FF5A36",       // Coral / orange accent graphic
    coralSoft: "rgba(255, 90, 54, 0.12)",
    coralInk: "#FFFFFF",
    hairline: "#E5E0D8",    // Fine Swiss structural grid & divider rule
    gridLine: "rgba(13, 13, 13, 0.045)",
    shadowAmbient: "0 28px 64px rgba(13, 13, 13, 0.09), 0 4px 16px rgba(13, 13, 13, 0.05)",
    shadowTight: "0 14px 34px rgba(13, 13, 13, 0.08)",
  },
  safeBox: {
    left: 64,
    right: 148,
    width: 868,
    top: 140,
    bottom: 610,
    height: 1170,
  },
  typeScale: {
    hero: 230,
    h1: 126,
    h2: 86,
    body: 50,
    small: 38,
    label: 28,
  },
} as const;

let cachedFonts: { display: string; sans: string; mono: string } | null = null;

export function loadStyle2Fonts(): { display: string; sans: string; mono: string } {
  if (cachedFonts) return cachedFonts;
  const sg = loadSpaceGrotesk("normal", { weights: ["300", "500", "700"], subsets: ["latin"] });
  const inter = loadInter("normal", { weights: ["300", "400", "600", "800"], subsets: ["latin"] });
  const mono = loadPlexMono("normal", { weights: ["500", "600"], subsets: ["latin"] });
  cachedFonts = {
    display: sg.fontFamily,
    sans: inter.fontFamily,
    mono: mono.fontFamily,
  };
  return cachedFonts;
}

/** Palette adapter so shared WordCaptions matches Style 2 seamlessly. */
export function getStyle2CaptionPalette(): Palette {
  const f = loadStyle2Fonts();
  return {
    bg: STYLE2.colors.bg,
    bgAlt: STYLE2.colors.surfaceAlt,
    spot: STYLE2.colors.coralSoft,
    spot2: "rgba(13, 13, 13, 0.03)",
    vignette: "rgba(13, 13, 13, 0.06)",
    grain: 0,
    surface: STYLE2.colors.surface,
    surfaceBorder: STYLE2.colors.hairline,
    shadow: STYLE2.colors.shadowTight,
    text: STYLE2.colors.ink,
    textMuted: STYLE2.colors.muted,
    accent: STYLE2.colors.coral,
    accentInk: STYLE2.colors.coralInk,
    accent2: STYLE2.colors.ink,
    highlight: STYLE2.colors.coral,
    good: "#1F7A4C",
    bad: "#D63B24",
    fonts: { display: f.sans, mono: f.mono },
  };
}
