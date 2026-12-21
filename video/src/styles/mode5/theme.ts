import { loadFont as loadInstrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { Easing, interpolate, spring } from "remotion";
import { THEME } from "../../theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

export const DESK_COLORS = {
  paper: "#F5F2EB",
  paperAlt: "#ECE7DC",
  gridLine: "rgba(25, 22, 18, 0.055)",
  ink: "#141414",
  inkSoft: "#3B3834",
  muted: "#87827A",
  crimson: "#D92B2B",
  crimsonDark: "#B31E1E",
  crimsonSoft: "rgba(217, 43, 43, 0.10)",
  card: "#FFFFFF",
  cardBorder: "rgba(20, 18, 15, 0.13)",
  cardShadow: "0 22px 54px rgba(20, 18, 15, 0.13), 0 4px 14px rgba(20, 18, 15, 0.07)",
  darkPanel: "#14161A",
  darkPanelAlt: "#1E2128",
  darkBorder: "rgba(255, 255, 255, 0.12)",
  bezel: "#161618",
  screenBg: "#0F172A",
  green: "#22C55E",
  amber: "#F59E0B",
  blue: "#2563EB",
} as const;

export const DESK_LAYOUT = {
  left: THEME.safeBox.left,
  right: 112, // Keep clear of TikTok right-edge buttons while giving generous desk stage width
  captionLeft: 100, // Nudged slightly right so top captions stay clear of TikTok top-left icons
  captionRight: 120,
  topCommentY: 270, // Clear of TikTok top bar on both iPhone (Dynamic Island + Friends) and Android (Search bar)
  topCaptionY: 314,
  stageTop: 500,
  stageBottom: 230,
} as const;

let cachedDeskFonts: { sans: string; serif: string; mono: string } | null = null;

export function loadDeskFonts(): { sans: string; serif: string; mono: string } {
  if (!cachedDeskFonts) {
    const inter = loadInter("normal", { weights: ["500", "600", "700", "800", "900"], subsets: ["latin"] });
    const serif = loadInstrumentSerif("italic", { weights: ["400"], subsets: ["latin"] });
    const mono = loadJetBrainsMono("normal", { weights: ["500", "600", "700"], subsets: ["latin"] });
    cachedDeskFonts = {
      sans: inter.fontFamily,
      serif: serif.fontFamily,
      mono: mono.fontFamily,
    };
  }
  return cachedDeskFonts;
}

/** Crisp tactile paper snap spring with tiny natural settle. */
export function deskSpring(frame: number, fps: number, delay = 0, stiffness = 210, damping = 20): number {
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping, stiffness, mass: 0.9 },
  });
}

/** Tactile paper card entrance (slight tilt settle + gentle rise). */
export function paperCardEnter(frame: number, fps: number, delay = 0, tiltDeg = 0) {
  const p = deskSpring(frame, fps, delay, 195, 22);
  return {
    opacity: interpolate(p, [0, 0.35], [0, 1], CLAMP),
    y: interpolate(p, [0, 1], [36, 0], CLAMP),
    scale: interpolate(p, [0, 1], [0.94, 1], CLAMP),
    rotate: interpolate(p, [0, 1], [tiltDeg * 2.2, tiltDeg], CLAMP),
    progress: p,
  };
}

/** Smooth stroke progress (0..1) for hand-drawn red-ink SVG overlays. */
export function inkDrawProgress(frame: number, fps: number, delay = 6, durationSec = 0.38): number {
  const span = Math.max(6, Math.round(fps * durationSec));
  return interpolate(frame, [delay, delay + span], [0, 1], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });
}
