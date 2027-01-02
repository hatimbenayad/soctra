import { fitText } from "@remotion/layout-utils";

/**
 * Safely compute a clamped font size using `@remotion/layout-utils` `fitText`
 * so AI-authored headlines never clip or overflow across Default, Mode 5, 6, or 7.
 */
export function computeFittedFontSize(
  text: string,
  withinWidth: number,
  fontFamily: string,
  fontWeight: string | number = "800",
  minPx = 36,
  maxPx = 88,
): number {
  const clean = (text || "").trim();
  if (!clean) return maxPx;
  try {
    const { fontSize } = fitText({
      text: clean,
      withinWidth: Math.max(120, withinWidth),
      fontFamily,
      fontWeight: String(fontWeight),
    });
    if (!Number.isFinite(fontSize) || fontSize <= 0) return maxPx;
    return Math.max(minPx, Math.min(maxPx, fontSize));
  } catch {
    return maxPx;
  }
}
