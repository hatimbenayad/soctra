import { loadFont as loadCairo } from "@remotion/google-fonts/Cairo";

const cairoFont = loadCairo();

export const CAIRO_FONT_FAMILY = cairoFont.fontFamily;

const RTL_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function isRtlText(text?: string | null): boolean {
  return RTL_CHAR_RE.test(text || "");
}

export function hasRtlWords(words: ReadonlyArray<{ word?: string }>): boolean {
  return words.some((w) => isRtlText(w.word));
}
