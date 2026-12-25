import { loadFont as loadInstrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { spring } from "remotion";

const inter = loadInter("normal", { weights: ["400", "500", "600", "700", "800"], subsets: ["latin"] });
const serif = loadInstrumentSerif("italic", { weights: ["400"], subsets: ["latin"] });
const mono = loadJetBrainsMono("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });

export const DEFAULT_FONTS = {
  sans: inter.fontFamily,
  serifItalic: serif.fontFamily,
  mono: mono.fontFamily,
};

export const DEFAULT_COLORS = {
  // Light minimalist square-grid canvas
  bgLight: "#FAFAF9",
  gridLight: "rgba(15, 23, 42, 0.055)",
  ambientLight: "rgba(30, 58, 138, 0.055)",
  inkLight: "#111318",
  mutedLight: "#5B6472",

  // Dark high-contrast navy-charcoal flip canvas (zero neon)
  bgDark: "#0E1525",
  gridDark: "rgba(255, 255, 255, 0.06)",
  ambientDark: "rgba(30, 58, 138, 0.22)",
  inkDark: "#F8FAFC",
  mutedDark: "#94A3B8",

  // Crisp editorial dark-blue accents + monochrome surfaces
  navy: "#1E3A8A",
  navyBright: "#1D4ED8",
  navySoft: "#DBEAFE",
  navyOnDark: "#93C5FD",

  surface: "#FFFFFF",
  surfaceSubtle: "#F3F4F6",
  surfaceDark: "#151922",
  surfaceDarkCard: "#1B2232",
  borderLight: "rgba(15, 23, 42, 0.10)",
  borderDark: "rgba(255, 255, 255, 0.12)",

  confirmGreen: "#15803D",
  shadowSoft: "0 20px 50px rgba(15, 23, 42, 0.09), 0 4px 14px rgba(15, 23, 42, 0.04)",
  shadowHeavy: "0 28px 64px rgba(10, 14, 24, 0.24)",
  shadowSticker: "0 14px 30px rgba(15, 23, 42, 0.18)",
} as const;

export const DEFAULT_LAYOUT = {
  // Safe margins verified for iPhone 14 Pro & Oppo A78 TikTok/Reels overlays
  left: 78,
  right: 78,
  progressTop: 184,
  headerTop: 222,
  stageTop: 430,
  stageBottom: 380,
  captionBottom: 290,
  gridSize: 54,
} as const;

export function tactileSpring(
  frame: number,
  fps: number,
  delayFrames = 0,
  stiffness = 190,
  damping = 24,
): number {
  return spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: { stiffness, damping, mass: 0.9 },
  });
}
