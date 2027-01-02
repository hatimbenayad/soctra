"""Local image preparation & background removal for Mode 6 (Nano Banana cutouts)."""

from __future__ import annotations

import hashlib
from collections import deque
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Literal

import numpy as np

from soctra.models import SoctraError, ToolMissingError

if TYPE_CHECKING:
    from PIL import Image as PILImage

BgRemovalMethod = Literal["auto", "rembg", "floodfill"]
DepthMethod = Literal["auto", "depth_anything", "heuristic"]


@dataclass(frozen=True)
class LayeredImageAssets:
    """Local 2.5D parallax asset bundle generated from a single source image."""

    foreground_path: Path
    background_path: Path
    depth_map_path: Path
    method: str


def _load_pil_image():
    try:
        from PIL import Image

        return Image
    except ImportError as exc:  # pragma: no cover - defensive guard
        raise ToolMissingError("Pillow is required for Mode 6 image preparation. Install with: pip install Pillow") from exc


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()[:16]


def _floodfill_remove_bg(img: "PILImage.Image", tolerance: float = 38.0, feather: float = 16.0) -> "PILImage.Image":
    """Remove a uniform outer background cleanly via border-connected color floodfill + soft edge alpha."""
    Image = _load_pil_image()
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


def _clean_studio_cutout(rgba: "PILImage.Image", src_rgb: np.ndarray) -> "PILImage.Image":
    """Suppress pale studio halo & clear enclosed pure-white holes when source corners are pure white."""
    Image = _load_pil_image()
    arr = np.asarray(rgba, dtype=np.float32)
    h, w, _ = arr.shape
    if h < 4 or w < 4:
        return rgba

    corners = np.array(
        [src_rgb[0, 0], src_rgb[0, w - 1], src_rgb[h - 1, 0], src_rgb[h - 1, w - 1]],
        dtype=np.float32,
    )
    bg_rgb = np.median(corners, axis=0)
    # Only apply white-studio halo cleanup when corners are genuinely clean bright white
    if float(np.min(bg_rgb)) < 238.0 or float(np.max(bg_rgb) - np.min(bg_rgb)) > 15.0:
        return rgba

    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3]
    max_c = np.max(rgb, axis=2)
    min_c = np.min(rgb, axis=2)
    chroma = max_c - min_c
    dist_white = np.linalg.norm(255.0 - rgb, axis=2)

    # Clear enclosed near-white holes (e.g., padlock shackles, handle loops) without touching metallic specular highlights
    hole = (dist_white < 20.0) & (chroma < 12.0) & (alpha < 252.0)
    # Also suppress milky grey/white halos on semi-transparent fringe pixels
    fringe = (alpha > 0.0) & (alpha < 215.0) & (chroma < 24.0) & (min_c > 175.0)
    alpha = np.where(hole, 0.0, alpha)
    alpha = np.where(fringe, alpha * np.clip((225.0 - min_c) / 60.0, 0.0, 1.0), alpha)

    # Decontaminate white background bleed from remaining semi-transparent colored edges
    a_norm = np.clip(alpha / 255.0, 0.0, 1.0)
    semi = (a_norm > 0.05) & (a_norm < 0.96)
    decontam = np.clip((rgb - 255.0 * (1.0 - a_norm[:, :, None])) / np.maximum(a_norm[:, :, None], 0.12), 0.0, 255.0)
    out = arr.copy()
    out[:, :, :3] = np.where(semi[:, :, None], decontam, rgb)
    out[:, :, 3] = alpha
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
        Image = _load_pil_image()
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

            src_rgba = im.convert("RGBA")
            src_rgb = np.asarray(src_rgba, dtype=np.float32)[:, :, :3]

            use_rembg = method in {"auto", "rembg"}
            if use_rembg:
                try:
                    import rembg  # type: ignore[import-not-found]

                    result = rembg.remove(src_rgba)
                    cleaned = _clean_studio_cutout(result, src_rgb)
                    cleaned.save(dest, format="PNG")
                    return dest
                except Exception:
                    if method == "rembg":
                        raise

            cutout = _clean_studio_cutout(_floodfill_remove_bg(src_rgba), src_rgb)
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


def _heuristic_depth_map(rgb: np.ndarray, alpha: np.ndarray | None = None) -> np.ndarray:
    """Fast local depth estimate (0=far, 255=near) combining saliency, center prior, and alpha."""
    h, w, _ = rgb.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    xn = (xx / max(1.0, float(w - 1))) - 0.5
    yn = (yy / max(1.0, float(h - 1))) - 0.5

    # Vertical ground-plane gradient (lower pixels read slightly closer) + soft radial center prior.
    radial = np.clip(1.0 - np.sqrt((xn * 1.45) ** 2 + (yn * 1.25) ** 2), 0.0, 1.0)
    vertical = np.clip((yy / max(1.0, float(h - 1))) * 0.65 + 0.18, 0.0, 1.0)

    # Local color-contrast saliency relative to border median RGB.
    border = np.concatenate([rgb[0, :, :], rgb[-1, :, :], rgb[:, 0, :], rgb[:, -1, :]], axis=0)
    bg_med = np.median(border, axis=0)
    color_dist = np.linalg.norm(rgb - bg_med[None, None, :], axis=2)
    max_dist = float(np.percentile(color_dist, 98)) if color_dist.size else 1.0
    saliency = np.clip(color_dist / max(12.0, max_dist), 0.0, 1.0)

    # Combine smoothly; if alpha foreground mask exists, elevate foreground pixels cleanly.
    depth = 0.42 * saliency + 0.36 * radial + 0.22 * vertical
    if alpha is not None and float(np.min(alpha)) < 240.0:
        fg = np.clip(alpha / 255.0, 0.0, 1.0)
        depth = 0.25 * vertical + 0.75 * fg

    d_min, d_max = float(depth.min()), float(depth.max())
    if d_max - d_min > 1e-5:
        depth = (depth - d_min) / (d_max - d_min)
    return np.clip(depth * 255.0, 0, 255).astype(np.uint8)


def generate_depth_map(
    input_path: Path | str,
    output_path: Path | str | None = None,
    *,
    method: DepthMethod = "auto",
    cache_dir: Path | str | None = None,
) -> Path:
    """Generate a local grayscale 2.5D depth map PNG (near=white, far=black).

    Uses ``Depth Anything V2`` via ``depth_anything_v2`` or ``transformers`` when installed,
    and falls back cleanly to a zero-dependency NumPy/Pillow saliency + alpha heuristic so
    2.5D parallax works offline without extra heavyweight models.
    """
    from PIL import ImageFilter

    src = Path(input_path)
    if not src.is_file():
        raise SoctraError(f"Scene image file not found: {src}")

    if output_path is not None:
        dest = Path(output_path)
    elif cache_dir is not None:
        digest = _sha256_file(src)
        dest = Path(cache_dir) / f"{src.stem}_{digest}_depth.png"
    else:
        dest = src.with_name(f"{src.stem}_depth.png")

    dest.parent.mkdir(parents=True, exist_ok=True)
    if cache_dir is not None and output_path is None and dest.is_file():
        return dest

    Image = _load_pil_image()
    with Image.open(src) as im:
        im.load()
        rgba = im.convert("RGBA")
        arr = np.asarray(rgba, dtype=np.float32)
        rgb_pil = rgba.convert("RGB")

    # Optional Depth Anything V2 via transformers pipeline (100% local once cached).
    if method in {"auto", "depth_anything"}:
        try:
            from transformers import pipeline  # type: ignore[import-not-found]

            est = pipeline(task="depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf")
            pred = est(rgb_pil)["depth"]
            depth_img = pred.convert("L").resize(rgba.size, Image.Resampling.BILINEAR)
            depth_img = depth_img.filter(ImageFilter.GaussianBlur(radius=1.5))
            depth_img.save(dest, format="PNG")
            return dest
        except Exception:
            if method == "depth_anything":
                raise

    depth_arr = _heuristic_depth_map(arr[:, :, :3], arr[:, :, 3])
    depth_img = Image.fromarray(depth_arr, mode="L").filter(ImageFilter.GaussianBlur(radius=4.0))
    depth_img.save(dest, format="PNG")
    return dest


def prepare_layered_parallax(
    input_path: Path | str,
    *,
    cache_dir: Path | str | None = None,
    bg_method: BgRemovalMethod = "auto",
    depth_method: DepthMethod = "auto",
) -> LayeredImageAssets:
    """Split a static image into foreground cutout, infilled background plate, and depth map."""
    from PIL import ImageFilter

    src = Path(input_path)
    if not src.is_file():
        raise SoctraError(f"Scene image file not found: {src}")

    out_dir = Path(cache_dir) if cache_dir is not None else src.parent
    out_dir.mkdir(parents=True, exist_ok=True)
    digest = _sha256_file(src)

    fg_path = remove_image_background(
        src,
        output_path=out_dir / f"{src.stem}_{digest}_fg.png",
        method=bg_method,
    )
    depth_path = generate_depth_map(
        src,
        output_path=out_dir / f"{src.stem}_{digest}_depth.png",
        method=depth_method,
    )
    bg_path = out_dir / f"{src.stem}_{digest}_bg.png"

    Image = _load_pil_image()
    with Image.open(src) as im_src, Image.open(fg_path) as im_fg:
        im_src.load()
        im_fg.load()
        src_rgb = np.asarray(im_src.convert("RGB"), dtype=np.float32)
        fg_alpha = np.asarray(im_fg.convert("RGBA"), dtype=np.float32)[:, :, 3]

    # Simple hole-fill plate: replace foreground region with blurred background median blend
    # so 3-6% lateral parallax camera travel never exposes harsh background silhouettes.
    bg_mask = fg_alpha < 40.0
    if np.any(bg_mask):
        fill_color = np.median(src_rgb[bg_mask], axis=0)
    else:
        fill_color = np.median(src_rgb.reshape(-1, 3), axis=0)
    fg_weight = np.clip(fg_alpha / 255.0, 0.0, 1.0)[:, :, None]
    plate = src_rgb * (1.0 - fg_weight * 0.85) + fill_color[None, None, :] * (fg_weight * 0.85)
    plate_img = Image.fromarray(np.clip(plate, 0, 255).astype(np.uint8), mode="RGB")
    plate_img = plate_img.filter(ImageFilter.GaussianBlur(radius=14.0))
    plate_img.save(bg_path, format="PNG")

    resolved_method = "depth_anything" if depth_method == "depth_anything" else "auto_local"
    return LayeredImageAssets(
        foreground_path=fg_path,
        background_path=bg_path,
        depth_map_path=depth_path,
        method=resolved_method,
    )
