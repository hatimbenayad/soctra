# Spec 20: Local License-Checked Asset Library (`soctra.assets`)

## Purpose
Provide a curated (~150+ starting assets), 100% local, license-verified visual asset library (hand-drawn doodles, characters, scenes, objects, and offline icon sets) that automatically matches scene keywords and recolors cleanly to the active theme.

## Allowed & Prohibited Licenses
- **Allowed**: `CC0-1.0` / Public Domain, `MIT`, `Apache-2.0`, `ISC`, and the `unDraw` license (free commercial use, no attribution required, no redistribution as packs, no AI model training).
- **Disallowed without explicit user approval**: `CC BY` (requires attribution), `CC BY-SA`, Non-Commercial (`NC`), Humaaans (non-standard license — skipped unless approved), and unclear "free" terms.
- **License Proof**:
  - `license_url` MUST point to the exact page or license file stating the license (not a site's homepage — e.g. Open Doodles' about/license section or GitHub `LICENSE` file).
  - Save a plain-text copy of every source's license in `assets/library/licenses/<source>.txt`.
  - Record `source`, `license`, `license_url`, `download_date`, `original_filename`, and `sha256` for every asset in `assets/library/index.json` and `ASSETS.md`.

## Sources & Gate Rules
1. **Hand-drawn & Characters (Paper & Ink priority)**:
   - Open Doodles (`CC0-1.0`), Highlights (`CC0-1.0`), Illlustrations.co (`CC0-1.0`).
   - Open Peeps SVGs: requires a free account (login wall) — STOP and notify user so they can download by hand and drop into a local import folder if wanted.
   - Humaaans: skipped for now.
2. **Scene Illustrations**:
   - unDraw (`unDraw` license — read its official license page directly; never mislabel as CC0).
3. **Curated Clipart**:
   - Openclipart / FreeSVG.org (`CC0-1.0`), selectively curated only; skip real-person caricatures/portraits, logos, brands, and copyrighted characters.
4. **Offline Icon Sets**:
   - `@iconify-json/ph` (Phosphor) and/or `@iconify-json/tabler` (Tabler) via npm after reading each package's `LICENSE` file. Never call the live web API at render time. `lucide-react` stays as fallback.
- **Download Rules**: Official download packs, GitHub release archives, official download buttons, and npm packages only. No scraping loops, no hotlinking at render time. Stop immediately on CAPTCHA, login wall, or block. Target ~150 strong assets to start (do not pad to 600).

## Directory Layout & Manifest
```
assets/library/
  licenses/
    <source>.txt
  people/
  scenes/
  objects/
  icons/
  index.json
  contact-sheet.html
  missing_keywords.log
```
Each entry in `assets/library/index.json`:
```json
{
  "id": "open-doodles-reading",
  "file": "people/open-doodles-reading.svg",
  "original_filename": "ReadingDoodle.svg",
  "sha256": "...",
  "source": "Open Doodles",
  "family": "open-doodles",
  "license": "CC0-1.0",
  "license_url": "https://www.opendoodles.com/#about",
  "download_date": "2026-12-18",
  "tags": ["reading", "docs", "learn", "person"],
  "style": "doodle",
  "colors": ["#000000", "#ff6655", "#ffffff"],
  "ink_color": "#000000",
  "accent_color": "#ff6655",
  "recolorable": true,
  "drawable": true
}
```

## Import Cleaning & Color Pipeline (`soctra/assets_import.py`)
1. **Security & Size Gate**:
   - Strip `<script>` elements, inline `on*` event attributes, and external URLs (`http://`, `https://` in `href`/`xlink:href`).
   - Run **SVGO** optimization cleanly.
   - Reject files exceeding **200 KB** (`204,800` bytes) after SVGO so heavy Openclipart SVGs never stall rendering.
2. **Shape-to-Path & Transform Flattening**:
   - Convert basic SVG shapes (`circle`, `rect`, `ellipse`, `line`, `polygon`, `polyline`) to `<path d="...">` and flatten static `<g transform="...">` where applicable so `draw-on` (`evolvePath`) works reliably.
   - Detect and mark `"drawable": true` only when the cleaned SVG has meaningful stroked `<path>` geometry (falling back to `"pop-in"` in Remotion when `false`).
3. **Color Inspection & Mapping**:
   - Inspect all non-`none` hex/rgb colors present in each SVG and record `colors` in `index.json`.
   - Identify the darkest color as `ink_color` (mapped to `palette.text` at render time) and one chosen chromatic color as `accent_color` (mapped to `palette.accent`), leaving remaining colors untouched.
   - Set `"recolorable": true` only after visual inspection via the HTML contact sheet & multi-theme stills test.
4. **Tagging & Contact Sheet**:
   - Auto-tag from filenames, then enrich tags manually for channel topics (`ai`, `agent`, `code`, `server`, `money`, `security`, `tools`, `people`, `lock`, `rocket`, `chart`, `search`).
   - Generate `assets/library/contact-sheet.html` with SVG thumbnail, `id`, `family`, `style`, `recolorable`, `drawable`, and `tags` for fast human visual scan.

## Search, Synonyms & Missing Keyword Log (`soctra/assets.py`)
- **Synonym Map**: Expand query terms via a built-in `KEYWORD_SYNONYMS` map (e.g., `"paywall"` -> `["paywall", "lock", "money", "price", "price-tag", "coin", "credit-card"]`; `"agent"` -> `["agent", "robot", "ai", "bot", "chip"]`; `"repo"` -> `["code", "terminal", "git", "folder"]`).
- `find_assets(keywords, style=None, family=None, limit=3)`:
  - Enforces **family isolation**: when `family` is set, search ONLY within `family` (never falls back to another illustration family).
  - If zero assets match, returns a Lucide/icon fallback match (`is_fallback=True`) and appends the unmatched keyword(s) with timestamp to `assets/library/missing_keywords.log`.
- `load_soctra_config` `[assets]` table in `soctra.toml`:
  - `default_family = "open-doodles"` (Paper default), `missing_log = "assets/library/missing_keywords.log"`.

## Tests (`tests/test_assets.py`)
1. License & manifest validation: requires `license_url`, license proof text file, `sha256`, `original_filename`, and rejects disallowed licenses (`CC-BY-4.0`, `NC`).
2. Synonym expansion test: searching `"paywall"` finds assets tagged `"lock"`, `"money"`, or `"price"` (and tests missing-keyword logging on unknown terms).
3. Family isolation test: requesting `family="open-doodles"` with a query matching only `"undraw"` falls back to an icon, never returns an `"undraw"` illustration.
4. SVG import cleaner test: rejects >200 KB SVGs, strips `<script>` and external `href`s, converts `<rect>`/`<circle>` to `<path>`, lists colors, and maps `ink_color` / `accent_color` reliably.
5. Real `assets/library/index.json` verification test: ~150+ assets, every file exists on disk, `< 200 KB`, valid `sha256`, license proof file present, and `contact-sheet.html` exists.
