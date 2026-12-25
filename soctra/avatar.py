"""Local sprite-sheet slicer and die-cut sticker processor for animated lip-sync avatars."""

from __future__ import annotations

import hashlib
import json
from collections import deque
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from soctra.image_prep import _floodfill_remove_bg
from soctra.models import SoctraError, ToolMissingError


def _load_pil():
    try:
        from PIL import Image, ImageFilter

        return Image, ImageFilter
    except ImportError as exc:  # pragma: no cover
        raise ToolMissingError("Pillow is required for avatar processing. Install with: pip install Pillow") from exc


@dataclass(frozen=True)
class AvatarAsset:
    """Processed transparent sticker sprite sheet + grid dimensions."""

    sheet_path: Path
    meta_path: Path
    cols: int
    rows: int
    cell_size: int


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()[:16]


def _keep_largest_component(rgba_img):
    """Strip tiny isolated speckle artifacts outside the main cartoon head."""
    Image, _ = _load_pil()
    arr = np.asarray(rgba_img, dtype=np.uint8).copy()
    alpha = arr[:, :, 3]
    mask = alpha > 40
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)

    best_pixels: list[tuple[int, int]] = []
    # Find connected components using 4-connectivity (downsampled check isn't needed on ~450x450)
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return rgba_img

    # Fast BFS over opaque foreground components
    for y, x in zip(ys.tolist(), xs.tolist()):
        if visited[y, x]:
            continue
        comp: list[tuple[int, int]] = []
        q: deque[tuple[int, int]] = deque([(y, x)])
        visited[y, x] = True
        while q:
            cy, cx = q.popleft()
            comp.append((cy, cx))
            if cy > 0 and mask[cy - 1, cx] and not visited[cy - 1, cx]:
                visited[cy - 1, cx] = True
                q.append((cy - 1, cx))
            if cy + 1 < h and mask[cy + 1, cx] and not visited[cy + 1, cx]:
                visited[cy + 1, cx] = True
                q.append((cy + 1, cx))
            if cx > 0 and mask[cy, cx - 1] and not visited[cy, cx - 1]:
                visited[cy, cx - 1] = True
                q.append((cy, cx - 1))
            if cx + 1 < w and mask[cy, cx + 1] and not visited[cy, cx + 1]:
                visited[cy, cx + 1] = True
                q.append((cy, cx + 1))
        if len(comp) > len(best_pixels):
            best_pixels = comp

    keep = np.zeros((h, w), dtype=bool)
    if best_pixels:
        by, bx = zip(*best_pixels)
        keep[by, bx] = True

    arr[:, :, 3] = np.where(keep, arr[:, :, 3], 0)
    return Image.fromarray(arr, mode="RGBA")


def _add_die_cut_white_border(rgba_img, border_px: int = 12):
    """Add a smooth die-cut white vinyl sticker outline around a transparent cutout."""
    Image, ImageFilter = _load_pil()
    if border_px <= 0:
        return rgba_img

    w, h = rgba_img.size
    alpha = rgba_img.split()[3]
    # Repeated MaxFilter(3) approximates a smooth circular dilation
    dilated = alpha
    steps = max(1, border_px)
    for _ in range(steps):
        dilated = dilated.filter(ImageFilter.MaxFilter(3))
    dilated = dilated.filter(ImageFilter.GaussianBlur(radius=0.8))

    white_bg = Image.new("RGBA", (w, h), (255, 255, 255, 0))
    white_bg.putalpha(dilated)
    return Image.alpha_composite(white_bg, rgba_img)


def prepare_avatar_sheet(
    src_path: Path | str,
    output_dir: Path | str = Path("assets/avatars"),
    *,
    cols: int = 5,
    rows: int = 4,
    cell_size: int = 320,
    sticker_border_px: int = 12,
    force: bool = False,
) -> AvatarAsset:
    """Slice, clean, center-normalize, and outline a cols x rows cartoon avatar sprite sheet."""
    Image, _ = _load_pil()
    src = Path(src_path)
    if not src.is_file():
        raise SoctraError(f"Avatar image file not found: {src}")
    if cols < 1 or rows < 1:
        raise SoctraError("Avatar sprite sheet cols and rows must be >= 1.")

    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    digest = _sha256_file(src)
    sheet_path = out_dir / f"{src.stem}_{digest}_{cols}x{rows}_sheet.png"
    meta_path = sheet_path.with_suffix(".json")

    if not force and sheet_path.is_file() and meta_path.is_file():
        return AvatarAsset(sheet_path=sheet_path, meta_path=meta_path, cols=cols, rows=rows, cell_size=cell_size)

    with Image.open(src) as im:
        im.load()
        rgba_full = im.convert("RGBA")

    full_w, full_h = rgba_full.size
    raw_cell_w = full_w / cols
    raw_cell_h = full_h / rows

    sheet = Image.new("RGBA", (cols * cell_size, rows * cell_size), (0, 0, 0, 0))
    pad = sticker_border_px + 14
    max_content = max(32, cell_size - pad * 2)

    for r in range(rows):
        for c in range(cols):
            x0 = int(round(c * raw_cell_w))
            y0 = int(round(r * raw_cell_h))
            x1 = int(round((c + 1) * raw_cell_w))
            y1 = int(round((r + 1) * raw_cell_h))
            cell = rgba_full.crop((x0, y0, x1, y1))

            # Strip white background & stray speckles
            nobg = _floodfill_remove_bg(cell, tolerance=36.0, feather=14.0)
            cleaned = _keep_largest_component(nobg)

            bbox = cleaned.getbbox()
            if bbox is None:
                continue
            cropped = cleaned.crop(bbox)
            cw, ch = cropped.size
            scale = min(max_content / max(1, cw), max_content / max(1, ch))
            nw = max(1, int(round(cw * scale)))
            nh = max(1, int(round(ch * scale)))
            resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

            canvas = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
            px = (cell_size - nw) // 2
            py = (cell_size - nh) // 2
            canvas.paste(resized, (px, py), resized)

            outlined = _add_die_cut_white_border(canvas, border_px=sticker_border_px)
            sheet.paste(outlined, (c * cell_size, r * cell_size), outlined)

    sheet.save(sheet_path, format="PNG", optimize=True)
    meta = {
        "source": src.name,
        "cols": cols,
        "rows": rows,
        "cell_size": cell_size,
        "sticker_border_px": sticker_border_px,
    }
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    return AvatarAsset(sheet_path=sheet_path, meta_path=meta_path, cols=cols, rows=rows, cell_size=cell_size)


def load_avatar_meta(image_path: Path | str | None) -> tuple[int, int]:
    """Return (cols, rows) from a sidecar .json if present, else (1, 1)."""
    if image_path is None:
        return (1, 1)
    p = Path(image_path)
    meta_path = p.with_suffix(".json")
    if not meta_path.is_file():
        return (1, 1)
    try:
        data = json.loads(meta_path.read_text(encoding="utf-8"))
        cols = max(1, int(data.get("cols", 1)))
        rows = max(1, int(data.get("rows", 1)))
        return (cols, rows)
    except Exception:
        return (1, 1)
