"""Local image preparation & background removal for Mode 6 (Nano Banana cutouts)."""

from __future__ import annotations

import hashlib
from collections import deque
from pathlib import Path
from typing import Literal

import numpy as np
from PIL import Image

from soctra.models import SoctraError

BgRemovalMethod = Literal["auto", "rembg", "floodfill"]


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()[:16]


def _floodfill_remove_bg(img: Image.Image, tolerance: float = 38.0, feather: float = 16.0) -> Image.Image:
    """Remove a uniform outer background cleanly via border-connected color floodfill + soft edge alpha."""
    rgba = img.convert("RGBA")
    arr = np.asarray(rgba, dtype=np.float32)
    h, w, _ = arr.shape
    if h < 2 or w < 2:
        return rgba

    # Sample the 4 corners and take the median RGB as the outer background key color
    corners = np.array(
        [
            arr[0, 0, :3],
            arr[0, w - 1, :3],
            arr[h - 1, 0, :3],
            arr[h - 1, w - 1, :3],
        ],
        dtype=np.float32,
    )
    bg_rgb = np.median(corners, axis=0)
    dist = np.linalg.norm(arr[:, :, :3] - bg_rgb[None, None, :], axis=2)

    visited = np.zeros((h, w), dtype=bool)
    bg_mask = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    soft_limit = tolerance + feather
    # Seed all border pixels close to bg_rgb
    for x in range(w):
        for y in (0, h - 1):
            if dist[y, x] <= soft_limit and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(1, h - 1):
        for x in (0, w - 1):
            if dist[y, x] <= soft_limit and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        bg_mask[cy, cx] = True
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                if dist[ny, nx] <= soft_limit:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    alpha = arr[:, :, 3].copy()
    # Smooth transition along the connected background boundary
    ramp = np.clip((dist - tolerance) / max(1.0, feather), 0.0, 1.0) * 255.0
    alpha = np.where(bg_mask, np.minimum(alpha, ramp), alpha)

    out = arr.copy()
    out[:, :, 3] = np.where(bg_mask & (dist <= tolerance), 0.0, alpha)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), mode="RGBA")


def remove_image_background(
    input_path: Path | str,
    output_path: Path | str | None = None,
    *,
    method: BgRemovalMethod = "auto",
    cache_dir: Path | str | None = None,
) -> Path:
    """Strip image background locally into a transparent RGBA PNG (`rembg` with floodfill fallback)."""
    src = Path(input_path)
    if not src.is_file():
        raise SoctraError(f"Scene image file not found: {src}")

    if output_path is not None:
        dest = Path(output_path)
    elif cache_dir is not None:
        digest = _sha256_file(src)
        dest = Path(cache_dir) / f"{src.stem}_{digest}_nobg.png"
    else:
        dest = src.with_name(f"{src.stem}_nobg.png")

    dest.parent.mkdir(parents=True, exist_ok=True)
    if cache_dir is not None and output_path is None and dest.is_file():
        return dest

    try:
        with Image.open(src) as im:
            im.load()
            has_existing_alpha = (
                im.mode in {"RGBA", "LA"}
                and int(np.min(np.asarray(im.convert("RGBA"))[:, :, 3])) < 16
            )
            if has_existing_alpha:
                rgba = im.convert("RGBA")
                rgba.save(dest, format="PNG")
                return dest

            use_rembg = method in {"auto", "rembg"}
            if use_rembg:
                try:
                    import rembg  # type: ignore[import-not-found]

                    result = rembg.remove(im.convert("RGBA"))
                    result.save(dest, format="PNG")
                    return dest
                except Exception:
                    if method == "rembg":
                        raise

            cutout = _floodfill_remove_bg(im)
            cutout.save(dest, format="PNG")
            return dest
    except SoctraError:
        raise
    except Exception as exc:
        raise SoctraError(f"Failed to remove background from '{src}': {exc}") from exc


def prepare_scene_image(
    src_path: Path | str,
    *,
    remove_background: bool = False,
    cache_dir: Path | str | None = None,
    method: BgRemovalMethod = "auto",
) -> Path:
    """Validate a scene image and optionally convert it into a zero-background RGBA cutout PNG."""
    src = Path(src_path)
    if not src.is_file():
        raise SoctraError(f"Scene image file not found: {src}")
    if not remove_background:
        return src
    return remove_image_background(src, method=method, cache_dir=cache_dir)
