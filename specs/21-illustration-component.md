# Spec 21: Remotion `<Illustration>` Component, Recoloring & Stills Test

## Purpose
Render local curated SVGs from `assets/library/` inside Remotion scenes with per-instance ID scoping, theme-aware color mapping (`ink_color` -> `palette.text`, `accent_color` -> `palette.accent`), four deterministic frame-driven animations, safe-box containment, and single-family consistency.

## Config (`soctra.toml`)
```toml
[assets]
default_family = "tabler"
```
- `tabler` (MIT stroked vector icons, `drawable: true`) is the default family when icons/illustrations are explicitly requested; by default, scenes render purely typographic/editorial visuals without forcing any icons or illustrations unless requested by the user.
- If a scene requests a keyword that has no asset in the active video's `family`, `find_assets` falls back to an icon (`lucide` or offline icon), **never** mixing another illustration family into the video.

## `<Illustration>` Component (`video/src/components/Illustration.tsx`)
```tsx
export type IllustrationAnimation =
  | "draw-on"
  | "pop-in"
  | "idle"
  | "sticker-slide";

interface IllustrationProps {
  id: string;
  animation?: IllustrationAnimation;
  palette: Palette;
  accentColor?: string;
  size?: number;
  delay?: number;
}
```
1. **Per-Instance ID Prefixing**:
   - Use React `useId()` (sanitized to alphanumeric prefix `illust_<uid>_`) to rewrite all `id="..."`, `url(#...)`, `href="#..."`, and `xlink:href="#..."` references inside inlined SVGs so multiple `<Illustration>` instances on the same frame never collide on `<clipPath>`, `<linearGradient>`, or `<mask>` IDs.
2. **Theme-Aware Recoloring**:
   - When `entry.recolorable` is `true`, replace `entry.ink_color` occurrences with `palette.text` and `entry.accent_color` occurrences with `accentColor ?? palette.accent` (leaving unmapped colors intact).
   - Non-recolorable assets render in their original colors without distortion.
3. **Four Built-In Animations (All `useCurrentFrame()` + `spring()`)**:
   - **`draw-on`**: Checks `entry.drawable`. If `true`, draws SVG `<path>` strokes progressively using `@remotion/paths` (`evolvePath`) before fading fills from `0` to `1`. If `entry.drawable === false`, automatically falls back to **`pop-in`**.
   - **`pop-in`**: `spring({ frame: frame - delay, fps, config: { damping: 12, stiffness: 180, mass: 0.8 } })` scaling `0 -> 1.06 -> 1.0`.
   - **`idle`**: Entrance pop followed by smooth sway/bob using `Math.sin((frame - delay) / 18)`.
   - **`sticker-slide`**: Slides cleanly from horizontal offset into a **final resting box strictly inside `THEME.safeBox`** (`x: 64..932`, `y: 140..1310`, clear of bottom `610px` and right `148px`), styled as a Paper & Ink sticker (`palette.surface`, `2px solid palette.surfaceBorder`, `palette.shadow`).

## Deliverables & Verification
1. **HTML Contact Sheet (`assets/library/contact-sheet.html`)**: Generated first so the user can visually scan every asset (`id`, `family`, `recolorable`, `drawable`, thumbnail) in under 2 minutes.
2. **Multi-Theme Stills Test**: Render the **same scene** in `PAPER`, `SWISS`, and `EMBER` (`output/asset_stills/{paper,swiss,ember}.png`) to verify theme recoloring and per-instance ID scoping visually.
3. **15–20s Paper & Ink Test Video**: Render using **at least 5 different library assets** from a single consistent family (`open-doodles` + icon fallbacks), run 0.5s frame export inspection (voice match, safe zone, style consistency), and provide a concise honest report.
4. **Tests**: `pytest` (asset validation, synonyms, missing-keyword log, SVG cleaner, family isolation) and `npx tsc --noEmit`.
