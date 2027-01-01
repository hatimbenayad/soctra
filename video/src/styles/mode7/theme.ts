import { loadFont as loadInstrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { spring, staticFile } from "remotion";

const inter = loadInter("normal", { weights: ["400", "500", "600", "700", "800", "900"], subsets: ["latin"] });
const serifRegular = loadInstrumentSerif("normal", { weights: ["400"], subsets: ["latin"] });
const serifItalic = loadInstrumentSerif("italic", { weights: ["400"], subsets: ["latin"] });
const mono = loadJetBrainsMono("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });

export const MODE7_FONTS = {
  sans: inter.fontFamily,
  serif: serifRegular.fontFamily,
  serifItalic: serifItalic.fontFamily,
  mono: mono.fontFamily,
};

export const MODE7_COLORS = {
  paper: "#F7F7F5",
  paperGrid: "rgba(15, 23, 42, 0.065)",
  paperVignette: "rgba(15, 23, 42, 0.13)",
  ink: "#111318",
  inkMuted: "#5B6472",

  ide: "#1D1F21",
  ideSurface: "#25272A",
  ideBorder: "rgba(255, 255, 255, 0.09)",
  ideText: "#D4D4D4",
  ideMuted: "#7F848E",

  // VS Code Dark+ inspired syntax palette
  syntaxKeyword: "#C586C0",
  syntaxString: "#CE9178",
  syntaxComment: "#6A9955",
  syntaxNumber: "#B5CEA8",
  syntaxFunction: "#DCDCAA",
  syntaxType: "#4EC9B0",
  syntaxPunctuation: "#808080",

  blueBrush: "#3B82F6",
  crimson: "#DC2626",
  emerald: "#10B981",
  white: "#FFFFFF",
} as const;

export const MODE7_LAYOUT = {
  width: 1080,
  height: 1920,
  // Three-band layout: top visual, mid-lower subtitle, bottom centered presenter.
  topBand: { top: 130, bottom: 920, left: 64, right: 64, width: 952, height: 790 },
  subtitleBand: { top: 960, bottom: 1090, left: 64, right: 64, width: 952, height: 130 },
  presenterBand: { top: 1090, bottom: 1640, left: 90, right: 90, width: 900, height: 550 },
  presenter: { width: 460, bottom: 240 },
} as const;

export const CREATOR_CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

export function creatorSpring(frame: number, fps: number, delay = 0, stiffness = 190, damping = 22): number {
  return spring({ frame: Math.max(0, frame - delay), fps, config: { stiffness, damping, mass: 0.9 } });
}

/** Resolve staged local assets to staticFile(), leaving URLs and data URIs untouched. */
export function resolveMediaSrc(src: string | undefined | null): string | undefined {
  if (!src) return undefined;
  if (src.startsWith("http://") || src.startsWith("https://") || src.startsWith("data:")) return src;
  return staticFile(src);
}

export function isVideoMedia(src: string | undefined | null): boolean {
  if (!src) return false;
  const clean = src.split("?")[0].toLowerCase();
  return clean.endsWith(".mp4") || clean.endsWith(".webm") || clean.endsWith(".mov");
}
