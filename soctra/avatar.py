"""Local sprite-sheet slicer and die-cut sticker processor for animated lip-sync avatars."""

from __future__ import annotations

import hashlib
import json
from collections import deque
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from soctra.image_prep import _floodfill_remove_bg
from soctra.models import AvatarConfig, SoctraError, ToolMissingError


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


@dataclass(frozen=True)
class AvatarPack:
    """Optional trio of processed avatar sheets for Mode 7's hybrid presenter."""

    head: AvatarAsset | None = None
    bodies: AvatarAsset | None = None
    emotions: AvatarAsset | None = None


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


def _strip_tiny_components(rgba_img, min_area: int):
    """Keep every disconnected foreground shape above min_area (torso, hands, props)."""
    Image, _ = _load_pil()
    arr = np.asarray(rgba_img, dtype=np.uint8).copy()
    alpha = arr[:, :, 3]
    mask = alpha > 40
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    keep = np.zeros((h, w), dtype=bool)

    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return rgba_img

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
        if len(comp) >= max(1, min_area):
            by, bx = zip(*comp)
            keep[by, bx] = True

    arr[:, :, 3] = np.where(keep, arr[:, :, 3], 0)
    return Image.fromarray(arr, mode="RGBA")


def _strip_outer_white_halo(rgba_img):
    """Strip baked-in white die-cut sticker borders and faint speckled outer rims.

    Floods 4-connected from transparent pixels through near-white paint and up to 3px
    of faint low-chroma boundary speckle. Dark comic ink blocks the flood, so enclosed
    white eyes / teeth stay intact.
    """
    Image, _ = _load_pil()
    arr = np.asarray(rgba_img, dtype=np.uint8).copy()
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    h, w = a.shape
    if h == 0 or w == 0:
        return rgba_img

    max_rgb = np.maximum(np.maximum(r, g), b)
    min_rgb = np.minimum(np.minimum(r, g), b)
    mean_rgb = (r.astype(np.int16) + g.astype(np.int16) + b.astype(np.int16)) / 3.0
    near_white = (r >= 218) & (g >= 218) & (b >= 218) & (a > 40)
    speckle = ((max_rgb - min_rgb) < 80) & (mean_rgb >= 155) & (a > 40) & ~near_white

    # 0-1 BFS: transparent / near-white pixels cost 0, boundary speckle costs 1
    # (at most 3 consecutive speckle steps inward from transparency).
    best = np.full((h, w), 4, dtype=np.uint8)
    # Seed only transparent pixels on the contour of surviving content (fast).
    opaque = a > 40
    contour = np.zeros((h, w), dtype=bool)
    contour[1:, :] |= (~opaque[1:, :]) & opaque[:-1, :]
    contour[:-1, :] |= (~opaque[:-1, :]) & opaque[1:, :]
    contour[:, 1:] |= (~opaque[:, 1:]) & opaque[:, :-1]
    contour[:, :-1] |= (~opaque[:, :-1]) & opaque[:, 1:]
    seeded = (a <= 40) & contour
    best[seeded] = 0
    q: deque[tuple[int, int]] = deque()
    ys, xs = np.nonzero(seeded)
    for y, x in zip(ys.tolist(), xs.tolist()):
        q.append((y, x))
    for x in range(w):
        for y in (0, h - 1):
            if near_white[y, x] and best[y, x] > 0:
                best[y, x] = 0
                q.append((y, x))
    for y in range(1, h - 1):
        for x in (0, w - 1):
            if near_white[y, x] and best[y, x] > 0:
                best[y, x] = 0
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        cur = int(best[cy, cx])
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if ny < 0 or ny >= h or nx < 0 or nx >= w or best[ny, nx] <= cur:
                continue
            if a[ny, nx] <= 40 or near_white[ny, nx]:
                cost = 0
            elif speckle[ny, nx]:
                cost = 1
            else:
                continue
            nxt = cur + cost
            if nxt <= 3 and nxt < int(best[ny, nx]):
                best[ny, nx] = nxt
                if cost == 0:
                    q.appendleft((ny, nx))
                else:
                    q.append((ny, nx))

    flooded = best <= 3
    # 1px gentle alpha feather on the immediate edge touching surviving content.
    edge = np.zeros((h, w), dtype=bool)
    edge[1:, :] |= flooded[:-1, :] & ~flooded[1:, :]
    edge[:-1, :] |= flooded[1:, :] & ~flooded[:-1, :]
    edge[:, 1:] |= flooded[:, :-1] & ~flooded[:, 1:]
    edge[:, :-1] |= flooded[:, 1:] & ~flooded[:, :-1]
    feathered = edge & (a > 40)
    arr[:, :, 3] = np.where(flooded, 0, np.where(feathered, (a * 0.55).astype(np.uint8), a))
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
    keep_all_components: bool = False,
    uniform_scale: bool = False,
    align_v: str = "center",
) -> AvatarAsset:
    """Slice, clean, center-normalize, and outline a cols x rows cartoon avatar sprite sheet."""
    Image, _ = _load_pil()
    src = Path(src_path)
    if not src.is_file():
        raise SoctraError(f"Avatar image file not found: {src}")
    if cols < 1 or rows < 1:
        raise SoctraError("Avatar sprite sheet cols and rows must be >= 1.")
    if sticker_border_px < 0:
        raise SoctraError("Avatar sticker_border_px must be >= 0.")
    if align_v not in {"center", "top", "bottom"}:
        raise SoctraError("Avatar align_v must be 'center', 'top', or 'bottom'.")

    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    digest = _sha256_file(src)
    tokens: list[str] = []
    if uniform_scale:
        tokens.append("uni")
    if align_v != "center":
        tokens.append(f"v{align_v}")
    if sticker_border_px != 12 or keep_all_components:
        tokens.append(f"b{sticker_border_px}_{'all' if keep_all_components else 'main'}")
    cache_suffix = f"_{'_'.join(tokens)}" if tokens else ""
    sheet_path = out_dir / f"{src.stem}_{digest}_{cols}x{rows}{cache_suffix}_sheet.png"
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

    # First pass: clean each cell and collect tight crops for optional shared scaling.
    crops = []
    for r in range(rows):
        for c in range(cols):
            x0 = int(round(c * raw_cell_w))
            y0 = int(round(r * raw_cell_h))
            x1 = int(round((c + 1) * raw_cell_w))
            y1 = int(round((r + 1) * raw_cell_h))
            cell = rgba_full.crop((x0, y0, x1, y1))

            # Strip white background & stray speckles
            nobg = _floodfill_remove_bg(cell, tolerance=36.0, feather=14.0)
            if sticker_border_px == 0:
                nobg = _strip_outer_white_halo(nobg)
            if keep_all_components:
                # Detached hands / props must survive; strip only tiny noise islands (< 0.2%).
                min_area = max(1, int(0.002 * cell.width * cell.height))
                cleaned = _strip_tiny_components(nobg, min_area=min_area)
            else:
                cleaned = _keep_largest_component(nobg)

            bbox = cleaned.getbbox()
            if bbox is None:
                continue
            crops.append((r, c, cleaned.crop(bbox)))

    shared_scale = 1.0
    if uniform_scale and crops:
        max_w = max(crop.width for _, _, crop in crops)
        max_h = max(crop.height for _, _, crop in crops)
        shared_scale = min(max_content / max(1, max_w), max_content / max(1, max_h))

    for r, c, cropped in crops:
        cw, ch = cropped.size
        scale = shared_scale if uniform_scale else min(max_content / max(1, cw), max_content / max(1, ch))
        nw = max(1, int(round(cw * scale)))
        nh = max(1, int(round(ch * scale)))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

        canvas = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
        px = (cell_size - nw) // 2
        if align_v == "top":
            py = pad
        elif align_v == "bottom":
            py = cell_size - pad - nh
        else:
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
        "keep_all_components": keep_all_components,
        "uniform_scale": uniform_scale,
        "align_v": align_v,
    }
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    return AvatarAsset(sheet_path=sheet_path, meta_path=meta_path, cols=cols, rows=rows, cell_size=cell_size)


def prepare_avatar_pack(
    avatar: AvatarConfig | None = None,
    *,
    output_dir: Path | str = Path("assets/avatars"),
    head_image: Path | str | None = None,
    head_cols: int | None = None,
    head_rows: int | None = None,
    bodies_image: Path | str | None = None,
    bodies_cols: int | None = None,
    bodies_rows: int | None = None,
    emotions_image: Path | str | None = None,
    emotions_cols: int | None = None,
    emotions_rows: int | None = None,
    sticker_border_px: int = 0,
    keep_all_components: bool = True,
    force: bool = False,
) -> AvatarPack:
    """Prepare any available Mode 7 presenter sheets (lip-sync head + waist-up bodies + emotions)."""
    cfg = avatar or AvatarConfig()
    head = head_image if head_image is not None else cfg.image
    bodies = bodies_image if bodies_image is not None else cfg.bodies_image
    emotions = emotions_image if emotions_image is not None else cfg.emotions_image
    head_c = head_cols if head_cols is not None else cfg.cols
    head_r = head_rows if head_rows is not None else cfg.rows
    bodies_c = bodies_cols if bodies_cols is not None else cfg.bodies_cols
    bodies_r = bodies_rows if bodies_rows is not None else cfg.bodies_rows
    emotions_c = emotions_cols if emotions_cols is not None else cfg.emotions_cols
    emotions_r = emotions_rows if emotions_rows is not None else cfg.emotions_rows

    def _prep(
        path: Path | str | None,
        cols: int,
        rows: int,
        *,
        uniform_scale: bool = False,
        align_v: str = "center",
    ) -> AvatarAsset | None:
        if path is None:
            return None
        p = Path(path)
        if not p.is_file():
            return None
        return prepare_avatar_sheet(
            p,
            output_dir=output_dir,
            cols=cols,
            rows=rows,
            sticker_border_px=sticker_border_px,
            keep_all_components=keep_all_components,
            uniform_scale=uniform_scale,
            align_v=align_v,
            force=force,
        )

    return AvatarPack(
        head=_prep(head, head_c, head_r),
        bodies=_prep(bodies, bodies_c, bodies_r, uniform_scale=True, align_v="top"),
        emotions=_prep(emotions, emotions_c, emotions_r, uniform_scale=True, align_v="bottom"),
    )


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
