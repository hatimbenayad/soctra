# Spec 36: Reusable Lip-Synced Cartoon Avatar Sticker (`soctra.avatar`)

## Objective
Turn any user-supplied `cols × rows` cartoon lip-sync sprite sheet (such as a 5×4 20-viseme sheet like `myface.png`) or single avatar PNG into a clean, transparent, die-cut white-outlined sticker that automatically lip-syncs to Kokoro-82M word timings in **Default Mode** (and remains reusable across all future videos via `soctra.toml`).

## Core Module (`soctra/avatar.py`)
- `prepare_avatar_sheet(src_path, output_dir, *, cols=5, rows=4, cell_size=320, sticker_border_px=12) -> AvatarAsset`:
  1. Splits `src_path` into `cols × rows` uniform cells.
  2. Strips outer white background via border-connected floodfill + removes stray border noise speckles.
  3. Normalizes head scale and bottom-center alignment across all `cols * rows` cells so mouth swaps have zero head jitter.
  4. Adds a crisp die-cut white sticker outline behind each cell.
  5. Outputs a transparent RGBA sprite sheet (`<stem>_<hash>_sheet.png`) + sidecar metadata JSON (`<stem>_<hash>_sheet.json`) with `cols`, `rows`, and `cell_size`.
- `load_avatar_meta(image_path) -> tuple[int, int]`: reads sidecar JSON if present; returns `(1, 1)` for standard single-image avatars.

## Remotion Component (`video/src/styles/default/AvatarSticker.tsx`)
- Renders either a single static/idle sticker (`cols=1, rows=1`) or a full **5×4 lip-sync sprite sheet** (`cols=5, rows=4`) using CSS sprite-cell positioning (`object-position` / `translate3d`).
- Syncs mouth visemes directly to Kokoro `words: WordTiming[]`:
  - Maps active word characters/digraphs (`oo/u/w`, `o`, `f/v`, `l/th`, `ee/i/ch/sh`, `a/e`, `m/b/p`) across `[word.start, word.end]` to matching mouth cells.
  - Falls back to gentle closed/smiling idle poses during silence.
- Adds subtle breathing bob, restrained `±2.5deg` head sway, micro keyword-hit scale pop, and smooth lower-left ↔ lower-right corner alternation per scene.

## Reusable Configuration & Privacy
- Add `AvatarConfig` (`[avatar]` in `soctra.toml`: `image`, `cols`, `rows`, `enabled`) in `soctra/models.py` & `soctra/config.py`.
- `build_video_from_script()` automatically picks up `config.avatar.image` when `avatar.enabled = true` and `presenter_image` is not explicitly overridden.
- Keep `assets/avatars/` and `myface.png` in `.gitignore` so personal face images remain local and private.
