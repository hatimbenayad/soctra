/**
 * Multilingual grapheme-to-viseme mapper for the 5x4 studio avatar sprite grid (cells 0..19),
 * optionally modulated by pre-computed per-frame vocal RMS energy (`0.0..1.0`).
 */

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARABIC_HARAKAT_RE = /[\u064B-\u065F\u0670]/;
const UNICODE_LETTER_RE = /\p{L}|\p{N}/u;

const ARABIC_BILABIAL = new Set(["ب", "م", "پ"]);
const ARABIC_LABIODENTAL = new Set(["ف", "ڤ"]);
const ARABIC_ROUNDED = new Set(["و", "ؤ", "\u064F", "\u064C"]);
const ARABIC_WIDE_EE = new Set(["ي", "ى", "ئ", "ش", "ج", "چ", "\u0650", "\u064D"]);
const ARABIC_OPEN_A = new Set([
  "ا", "أ", "إ", "آ", "ع", "ح", "ه", "ة", "ق", "خ", "غ", "\u064E", "\u064B", "\u0670",
]);
const ARABIC_TONGUE = new Set(["ل", "ر", "ث", "ذ", "ظ"]);
const ARABIC_ALVEOLAR = new Set(["س", "ص", "ز", "ت", "ط", "د", "ض", "ن"]);

const UNICODE_FALLBACK_CYCLE = [2, 3, 1, 4, 6, 10, 0, 5];

function applyEnergyModulation(cell: number, energy: number | undefined, totalCells: number): number {
  if (energy === undefined || totalCells < 19) {
    return cell % totalCells;
  }
  const e = Math.max(0, Math.min(1, energy));
  // Genuine quiet pause inside a word window -> gently rest mouth closed.
  if (e < 0.05) {
    return 18 % totalCells;
  }
  // Peak vocal energy boosts neutral/relaxed mouth shapes to more expressive open cells.
  if (e > 0.72) {
    if (cell === 2) return 3 % totalCells;
    if (cell === 10) return 11 % totalCells;
    if (cell === 1) return 12 % totalCells;
    if (cell === 4) return 5 % totalCells;
  }
  return cell % totalCells;
}

function pickArabicViseme(word: string, progress: number, totalCells: number): number {
  const chars = Array.from(word).filter(
    (ch) => (ARABIC_CHAR_RE.test(ch) || ARABIC_HARAKAT_RE.test(ch)) && ch !== "\u0640",
  );
  if (chars.length === 0) return 18 % totalCells;

  const scaled = Math.min(chars.length - 0.001, Math.max(0, progress) * chars.length);
  const charIdx = Math.floor(scaled);
  const subProgress = scaled - charIdx;
  const ch = chars[charIdx];

  let cell = 2;
  let isConsonant = true;

  if (ARABIC_BILABIAL.has(ch)) {
    cell = 0;
  } else if (ARABIC_LABIODENTAL.has(ch)) {
    cell = 8;
  } else if (ARABIC_ROUNDED.has(ch)) {
    cell = ch === "و" || ch === "ؤ" ? 9 : 4;
    isConsonant = false;
  } else if (ARABIC_WIDE_EE.has(ch)) {
    cell = 6;
    isConsonant = ch === "ش" || ch === "ج" || ch === "چ";
  } else if (ARABIC_OPEN_A.has(ch)) {
    cell = charIdx % 2 === 0 ? 3 : 11;
    isConsonant = false;
  } else if (ARABIC_TONGUE.has(ch)) {
    cell = 7;
  } else if (ARABIC_ALVEOLAR.has(ch)) {
    cell = 1;
  } else {
    cell = 10;
  }

  const nextChar = chars[charIdx + 1];
  const hasFollowingVowel =
    nextChar !== undefined &&
    (ARABIC_HARAKAT_RE.test(nextChar) ||
      ARABIC_OPEN_A.has(nextChar) ||
      ARABIC_ROUNDED.has(nextChar) ||
      nextChar === "ي" ||
      nextChar === "ى");
  if (isConsonant && !hasFollowingVowel && subProgress >= 0.52) {
    cell = charIdx % 3 === 0 ? 2 : charIdx % 3 === 1 ? 5 : 10;
  }

  return cell % totalCells;
}

function pickLatinViseme(clean: string, progress: number, totalCells: number): number {
  const charIdx = Math.min(clean.length - 1, Math.floor(Math.max(0, progress) * clean.length));
  const ch = clean[charIdx];
  const pair = clean.slice(charIdx, charIdx + 2);

  let cell = 2;
  if (pair === "oo" || pair === "ou" || ch === "w" || ch === "u") cell = 9;
  else if (pair === "th" || ch === "l" || ch === "r") cell = 7;
  else if (pair === "ee" || pair === "ch" || pair === "sh" || ch === "i" || ch === "y") cell = 6;
  else if (ch === "f" || ch === "v") cell = 8;
  else if (ch === "o") cell = 4;
  else if (ch === "m" || ch === "b" || ch === "p") cell = 0;
  else if (ch === "a") cell = charIdx % 2 === 0 ? 3 : 11;
  else if (ch === "e") cell = charIdx % 2 === 0 ? 2 : 12;
  else if ("sztcdn".includes(ch)) cell = 1;
  else cell = 10;
  return cell % totalCells;
}

/**
 * Map a spoken word (Latin, accented Latin, Arabic/Darija, or any Unicode script),
 * normalized progress [0..1], and optional vocal energy [0..1] to a viseme cell index.
 */
export function pickVisemeIndex(
  word: string,
  progress: number,
  totalCells: number,
  energy?: number,
): number {
  if (totalCells <= 1) return 0;
  if (!word || !word.trim()) return 18 % totalCells;

  let rawCell = 18 % totalCells;
  if (ARABIC_CHAR_RE.test(word)) {
    rawCell = pickArabicViseme(word, progress, totalCells);
  } else {
    const latinClean = word
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z]/g, "");
    if (latinClean) {
      rawCell = pickLatinViseme(latinClean, progress, totalCells);
    } else {
      const unicodeChars = Array.from(word).filter((ch) => UNICODE_LETTER_RE.test(ch));
      if (unicodeChars.length === 0) {
        return 18 % totalCells;
      }
      const scaled = Math.min(unicodeChars.length - 0.001, Math.max(0, progress) * unicodeChars.length);
      const idx = Math.floor(scaled);
      const sub = scaled - idx >= 0.5 ? 1 : 0;
      const code = unicodeChars[idx].codePointAt(0) ?? 0;
      rawCell = UNICODE_FALLBACK_CYCLE[(code + idx + sub) % UNICODE_FALLBACK_CYCLE.length] % totalCells;
    }
  }

  return applyEnergyModulation(rawCell, energy, totalCells);
}
