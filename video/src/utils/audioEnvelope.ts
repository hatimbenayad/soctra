/**
 * Deterministic lookup helper for pre-computed Python per-frame vocal RMS energy envelopes.
 */
export function sampleAudioEnergy(
  envelope: ReadonlyArray<number> | undefined,
  frame: number,
  fallback = 0,
): number {
  if (!envelope || envelope.length === 0) {
    return fallback;
  }
  const idx = Math.max(0, Math.min(envelope.length - 1, Math.round(frame)));
  const value = envelope[idx];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.min(1, value));
}
