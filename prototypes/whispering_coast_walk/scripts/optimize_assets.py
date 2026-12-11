#!/usr/bin/env python3
"""Offline asset optimizer, chroma-key/despill matter, and sprite sheet packer.

Reads master assets from assets_raw/ and writes size-optimized WebP assets to
assets/, pre-baked frame metadata to assets/sprites.json and
src/config/spritesData.js, plus visual QA strips in scripts/qa_preview/.
"""

from __future__ import annotations

import json
import os
from collections import deque
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets_raw"
OUT_DIR = ROOT / "assets"
QA_DIR = ROOT / "scripts" / "qa_preview"
JSON_OUT = OUT_DIR / "sprites.json"
JS_OUT = ROOT / "src" / "config" / "spritesData.js"

PAD = 4


def ensure_parent(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)


def dilate_mask(mask: np.ndarray, radius: int) -> np.ndarray:
    out = mask.copy()
    for _ in range(radius):
        cur = out.copy()
        h, w = cur.shape
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
            sy_s = slice(max(0, -dy), h - max(0, dy))
            sx_s = slice(max(0, -dx), w - max(0, dx))
            sy_d = slice(max(0, dy), h - max(0, -dy))
            sx_d = slice(max(0, dx), w - max(0, -dx))
            out[sy_d, sx_d] |= cur[sy_s, sx_s]
    return out


def remove_solid_bg_if_needed(im: Image.Image, tol: float = 46.0, feather: float = 22.0) -> Image.Image:
    """Chroma-key solid background (magenta/white/black/green) + despill edges if image is opaque."""
    rgba = im.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    h, w = arr.shape[:2]

    samples = [
        (0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1),
        (w // 2, 0), (0, h // 2), (w - 1, h // 2), (w // 2, h - 1),
    ]
    trans_count = sum(1 for sx, sy in samples if arr[sy, sx, 3] < 200)
    if trans_count >= 2:
        return rgba

    corner_rgb = np.array([arr[sy, sx, :3] for sx, sy in samples], dtype=np.float32)
    bg_rgb = np.median(corner_rgb, axis=0)
    r, g, b = float(bg_rgb[0]), float(bg_rgb[1]), float(bg_rgb[2])

    is_magenta = r > 180 and g < 85 and b > 180
    is_green = g > 170 and r < 95 and b < 95
    is_white = r > 220 and g > 220 and b > 220
    is_black = r < 38 and g < 38 and b < 38
    if not (is_magenta or is_green or is_white or is_black):
        return rgba

    rgb = arr[:, :, :3].astype(np.float32)
    dist = np.linalg.norm(rgb - bg_rgb[None, None, :], axis=2)
    r_ch, g_ch, b_ch = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    if is_magenta:
        excess_m = np.maximum(0.0, np.minimum(r_ch, b_ch) - g_ch)
        seed_mask = (dist <= 78.0) | (excess_m >= 155.0) | (arr[:, :, 3] < 20)
    elif is_green:
        excess_g = np.maximum(0.0, g_ch - np.maximum(r_ch, b_ch))
        seed_mask = (dist <= 78.0) | (excess_g >= 150.0) | (arr[:, :, 3] < 20)
    else:
        seed_mask = (dist <= tol + 4.0) | (arr[:, :, 3] < 20)

    is_bg = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if seed_mask[0, x] and not is_bg[0, x]:
            is_bg[0, x] = True
            q.append((0, x))
        if seed_mask[h - 1, x] and not is_bg[h - 1, x]:
            is_bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(1, h - 1):
        if seed_mask[y, 0] and not is_bg[y, 0]:
            is_bg[y, 0] = True
            q.append((y, 0))
        if seed_mask[y, w - 1] and not is_bg[y, w - 1]:
            is_bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cx > 0 and not is_bg[cy, cx - 1] and seed_mask[cy, cx - 1]:
            is_bg[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and not is_bg[cy, cx + 1] and seed_mask[cy, cx + 1]:
            is_bg[cy, cx + 1] = True
            q.append((cy, cx + 1))
        if cy > 0 and not is_bg[cy - 1, cx] and seed_mask[cy - 1, cx]:
            is_bg[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and not is_bg[cy + 1, cx] and seed_mask[cy + 1, cx]:
            is_bg[cy + 1, cx] = True
            q.append((cy + 1, cx))

    # Include enclosed small background pockets matching tight color threshold
    if is_magenta:
        tight_bg = (dist <= 95.0) & (excess_m >= 130.0) & (g_ch < 70.0)
    elif is_green:
        tight_bg = (dist <= 52.0) & (excess_g >= 170.0)
    else:
        tight_bg = dist <= max(10.0, tol * 0.45)
    is_bg |= tight_bg

    out = arr.copy()
    out[is_bg, 3] = 0

    if is_magenta or is_green:
        excess = excess_m if is_magenta else excess_g
        edge_band = (~is_bg) & dilate_mask(is_bg, 3)
        glow_band = (~is_bg) & dilate_mask(is_bg, 5) & (excess > 30.0)
        work_mask = edge_band | glow_band
        if np.any(work_mask):
            bg_frac = np.clip((excess[work_mask] - 10.0) / 170.0, 0.0, 1.0)
            orig_a = out[work_mask, 3].astype(np.float32)
            new_a = np.round(orig_a * (1.0 - bg_frac))
            new_a[new_a < 14] = 0
            out[work_mask, 3] = new_a.astype(np.uint8)

            despill_sub = work_mask.copy()
            full_frac = np.zeros((h, w), dtype=np.float32)
            full_frac[work_mask] = bg_frac
            despill_sub &= (out[:, :, 3] > 0) & (full_frac > 0.02)
            if np.any(despill_sub):
                sub_frac = full_frac[despill_sub]
                darken = np.where(sub_frac > 0.25, 1.0 - 0.22 * sub_frac, 1.0)
                if is_magenta:
                    g_vals = out[despill_sub, 1].astype(np.float32)
                    max_rb = np.clip(g_vals + 14.0, 0.0, 255.0)
                    r_new = np.minimum(out[despill_sub, 0].astype(np.float32), max_rb) * darken
                    b_new = np.minimum(out[despill_sub, 2].astype(np.float32), max_rb) * darken
                    g_new = g_vals * darken
                    out[despill_sub, 0] = np.clip(np.round(r_new), 0, 255).astype(np.uint8)
                    out[despill_sub, 1] = np.clip(np.round(g_new), 0, 255).astype(np.uint8)
                    out[despill_sub, 2] = np.clip(np.round(b_new), 0, 255).astype(np.uint8)
                else:
                    rb_max = np.maximum(out[despill_sub, 0], out[despill_sub, 2]).astype(np.float32)
                    max_g = np.clip(rb_max + 14.0, 0.0, 255.0)
                    r_new = out[despill_sub, 0].astype(np.float32) * darken
                    g_new = np.minimum(out[despill_sub, 1].astype(np.float32), max_g) * darken
                    b_new = out[despill_sub, 2].astype(np.float32) * darken
                    out[despill_sub, 0] = np.clip(np.round(r_new), 0, 255).astype(np.uint8)
                    out[despill_sub, 1] = np.clip(np.round(g_new), 0, 255).astype(np.uint8)
                    out[despill_sub, 2] = np.clip(np.round(b_new), 0, 255).astype(np.uint8)
    else:
        near_bg = (~is_bg) & dilate_mask(is_bg, 1)
        feather_mask = near_bg & (dist < tol + feather)
        if np.any(feather_mask):
            t = np.clip((dist[feather_mask] - tol * 0.6) / (feather + tol * 0.4), 0.0, 1.0)
            new_a = (out[feather_mask, 3].astype(np.float32) * t).astype(np.uint8)
            out[feather_mask, 3] = new_a

    return Image.fromarray(out, mode="RGBA")


def compute_weighted_centroid_x(alpha: np.ndarray, y0: int, y1: int) -> float:
    band = alpha[y0 : y1 + 1, :].astype(np.float64)
    mask = band > 36
    if not np.any(mask):
        return alpha.shape[1] * 0.5
    xs = np.arange(alpha.shape[1], dtype=np.float64)[None, :]
    weights = np.where(mask, band, 0.0)
    total = float(weights.sum())
    if total <= 0:
        return alpha.shape[1] * 0.5
    return float((xs * weights).sum() / total)


def save_qa_preview(key: str, strip: Image.Image, meta: dict[str, Any]) -> None:
    QA_DIR.mkdir(parents=True, exist_ok=True)
    # Checkerboard background so alpha edges & halo are immediately visible
    w, h = strip.size
    bg = Image.new("RGBA", (w, h), (42, 48, 60, 255))
    draw_bg = ImageDraw.Draw(bg)
    cell = 12
    for y in range(0, h, cell):
        for x in range(0, w, cell):
            if ((x // cell) + (y // cell)) % 2 == 0:
                draw_bg.rectangle([x, y, min(w - 1, x + cell - 1), min(h - 1, y + cell - 1)], fill=(56, 64, 78, 255))
    qa = Image.alpha_composite(bg, strip)
    draw = ImageDraw.Draw(qa)
    for fx, fy, fw, fh, ax, foot_y in meta["frames"]:
        draw.rectangle([fx, fy, fx + fw - 1, fy + fh - 1], outline=(56, 189, 248, 180), width=1)
        by = fy + foot_y
        draw.line([(fx, by), (fx + fw - 1, by)], fill=(74, 222, 128, 230), width=2)
        cx = fx + ax
        draw.line([(cx - 6, by), (cx + 6, by)], fill=(248, 113, 113, 255), width=2)
        draw.line([(cx, by - 12), (cx, by + 4)], fill=(248, 113, 113, 255), width=2)
    qa.save(QA_DIR / f"{key}.png", format="PNG")


def pack_frames_to_strip(
    frames_rgba: list[np.ndarray],
    target_h: int,
    centroid_band: tuple[float, float],
    scale_mode: str = "median",
) -> tuple[Image.Image, dict[str, Any]]:
    heights = sorted(f.shape[0] for f in frames_rgba)
    if scale_mode == "max":
        ref_raw_h = heights[-1]
    else:
        ref_raw_h = heights[len(heights) // 2]
    scale = target_h / max(1, ref_raw_h)

    scaled_imgs: list[Image.Image] = []
    scaled_heights: list[int] = []
    for arr in frames_rgba:
        fh, fw = arr.shape[:2]
        nw = max(1, round(fw * scale))
        nh = max(1, round(fh * scale))
        im = Image.fromarray(arr, mode="RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
        scaled_imgs.append(im)
        scaled_heights.append(nh)

    total_w = sum(im.width for im in scaled_imgs) + PAD * (len(scaled_imgs) + 1)
    max_h = max(im.height for im in scaled_imgs) + PAD * 2
    strip = Image.new("RGBA", (total_w, max_h), (0, 0, 0, 0))

    frame_meta: list[list[Any]] = []
    cur_x = PAD
    b0, b1 = centroid_band
    for im in scaled_imgs:
        y = max_h - PAD - im.height
        strip.paste(im, (cur_x, y))
        alpha = np.array(im)[:, :, 3]
        cy0 = min(im.height - 1, max(0, int(im.height * b0)))
        cy1 = min(im.height - 1, max(cy0, int(im.height * b1)))
        ax = round(compute_weighted_centroid_x(alpha, cy0, cy1), 1)
        frame_meta.append([cur_x, y, im.width, im.height, ax, im.height - 1])
        cur_x += im.width + PAD

    scaled_heights.sort()
    ref_h = int(target_h) if scale_mode == "max" else int(scaled_heights[len(scaled_heights) // 2])
    return strip, {"refHeight": ref_h, "frames": frame_meta}


def trim_rgba_frame(arr: np.ndarray, alpha_thr: int = 16) -> np.ndarray:
    ys, xs = np.where(arr[:, :, 3] > alpha_thr)
    if len(xs) == 0:
        return arr
    return arr[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def find_vertical_seam(alpha: np.ndarray, center_x: int, half_win: int) -> np.ndarray:
    """Find minimum-alpha vertical seam from top to bottom near center_x."""
    h, w = alpha.shape
    x0 = max(1, center_x - half_win)
    x1 = min(w - 1, center_x + half_win + 1)
    if x1 - x0 <= 2:
        return np.full(h, np.clip(center_x, 1, w - 1), dtype=np.int32)

    win_w = x1 - x0
    xs = np.arange(x0, x1, dtype=np.float32)
    dist_pen = 0.08 * np.abs(xs - float(center_x))

    dp = np.zeros((h, win_w), dtype=np.float32)
    back = np.zeros((h, win_w), dtype=np.int8)
    dp[0] = alpha[0, x0:x1].astype(np.float32) + dist_pen

    for y in range(1, h):
        prev = dp[y - 1]
        best_prev = prev.copy()
        step_dir = np.zeros(win_w, dtype=np.int8)

        # Left neighbor (dx = +1 from y-1 to y)
        cand_l = np.empty_like(prev)
        cand_l[0] = 1e12
        cand_l[1:] = prev[:-1] + 1.5
        mask_l = cand_l < best_prev
        best_prev = np.where(mask_l, cand_l, best_prev)
        step_dir = np.where(mask_l, -1, step_dir)

        # Right neighbor (dx = -1 from y-1 to y)
        cand_r = np.empty_like(prev)
        cand_r[-1] = 1e12
        cand_r[:-1] = prev[1:] + 1.5
        mask_r = cand_r < best_prev
        best_prev = np.where(mask_r, cand_r, best_prev)
        step_dir = np.where(mask_r, 1, step_dir)

        dp[y] = best_prev + alpha[y, x0:x1].astype(np.float32) + dist_pen
        back[y] = step_dir

    seam = np.zeros(h, dtype=np.int32)
    cur = int(np.argmin(dp[-1]))
    seam[-1] = x0 + cur
    for y in range(h - 1, 0, -1):
        cur = max(0, min(win_w - 1, cur + int(back[y, cur])))
        seam[y - 1] = x0 + cur
    return seam


def split_wide_component_seam(comp_rgba: np.ndarray, count: int) -> list[np.ndarray]:
    if count <= 1:
        return [trim_rgba_frame(comp_rgba)]
    h, w = comp_rgba.shape[:2]
    alpha = comp_rgba[:, :, 3]
    nom_w = w / count
    half_win = max(6, round(nom_w * 0.16))

    seams: list[np.ndarray] = []
    for j in range(1, count):
        cx = round(j * nom_w)
        seam = find_vertical_seam(alpha, cx, half_win)
        if seams:
            seam = np.maximum(seam, seams[-1] + 4)
        seams.append(seam)

    ys = np.arange(h)[:, None]
    xs = np.arange(w)[None, :]
    out_frames: list[np.ndarray] = []
    for j in range(count):
        mask = np.ones((h, w), dtype=bool)
        if j > 0:
            mask &= xs >= seams[j - 1][:, None]
        if j < count - 1:
            mask &= xs < seams[j][:, None]
        sub = np.zeros_like(comp_rgba)
        sub[mask] = comp_rgba[mask]
        out_frames.append(trim_rgba_frame(sub))
    return out_frames


def extract_connected_frames(arr: np.ndarray, expected_count: int) -> list[np.ndarray] | None:
    alpha = arr[:, :, 3]
    h, w = alpha.shape
    ds = 2
    sw, sh = (w + ds - 1) // ds, (h + ds - 1) // ds
    down_mask = (alpha[::ds, ::ds] > 24).astype(np.uint8)
    labels = np.zeros((sh, sw), dtype=np.int32)
    body_comps: list[tuple[int, int, int, int, int, int]] = []
    small_comps: list[tuple[int, int, int, int, int, int]] = []
    next_lbl = 1

    for y in range(sh):
        for x in range(sw):
            if down_mask[y, x] and labels[y, x] == 0:
                lbl = next_lbl
                next_lbl += 1
                q = deque([(y, x)])
                labels[y, x] = lbl
                area = 0
                minx = maxx = x
                miny = maxy = y
                while q:
                    cy, cx = q.popleft()
                    area += 1
                    if cx < minx: minx = cx
                    if cx > maxx: maxx = cx
                    if cy < miny: miny = cy
                    if cy > maxy: maxy = cy
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < sh and 0 <= nx < sw and down_mask[ny, nx] and labels[ny, nx] == 0:
                            labels[ny, nx] = lbl
                            q.append((ny, nx))
                comp_tuple = (
                    area, lbl,
                    minx * ds, min(w - 1, (maxx + 1) * ds),
                    miny * ds, min(h - 1, (maxy + 1) * ds),
                )
                if area >= 1000:
                    body_comps.append(comp_tuple)
                elif area >= 15:
                    small_comps.append(comp_tuple)

    if not body_comps:
        return None

    # Sort body components left-to-right, capping to expected_count largest if more exist
    if len(body_comps) >= expected_count:
        body_comps.sort(key=lambda c: c[0], reverse=True)
        chosen = sorted(body_comps[:expected_count], key=lambda c: c[2] + c[3])
        split_counts = [1] * expected_count
    else:
        chosen = sorted(body_comps, key=lambda c: c[2] + c[3])
        widths = [max(1, c[3] - c[2] + 1) for c in chosen]
        nom_w = w / expected_count
        split_counts = [max(1, round(cw / nom_w)) for cw in widths]
        while sum(split_counts) < expected_count:
            idx = max(range(len(chosen)), key=lambda i: widths[i] / split_counts[i])
            split_counts[idx] += 1
        while sum(split_counts) > expected_count:
            cands = [i for i in range(len(chosen)) if split_counts[i] > 1]
            if not cands:
                return None
            idx = min(cands, key=lambda i: widths[i] / split_counts[i])
            split_counts[idx] -= 1

    # Assign small detached components (e.g. ground flowers near feet) to nearest body component
    assigned_small: list[list[tuple[int, int, int, int, int, int]]] = [[] for _ in chosen]
    max_attach_dist = (w / expected_count) * 0.72
    for sc in small_comps:
        scx = (sc[2] + sc[3]) * 0.5
        best_i = -1
        best_d = 1e12
        for i, bc in enumerate(chosen):
            if split_counts[i] == 1:
                bcx = (bc[2] + bc[3]) * 0.5
                d = abs(scx - bcx)
            else:
                # Distance to nearest horizontal slot inside wide merged component
                bw = bc[3] - bc[2] + 1
                k = split_counts[i]
                d = min(abs(scx - (bc[2] + (j + 0.5) * bw / k)) for j in range(k))
            if d < best_d:
                best_d = d
                best_i = i
        if best_i >= 0 and best_d <= max_attach_dist:
            assigned_small[best_i].append(sc)

    frames_rgba: list[np.ndarray] = []
    for i, bc in enumerate(chosen):
        group = [bc] + assigned_small[i]
        lbl_match = np.zeros((sh, sw), dtype=bool)
        minx = min(c[2] for c in group)
        maxx = max(c[3] for c in group)
        miny = min(c[4] for c in group)
        maxy = max(c[5] for c in group)
        for c in group:
            lbl_match |= labels == c[1]

        dilated = lbl_match.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                shifted = np.zeros_like(lbl_match)
                sy_src = slice(max(0, -dy), sh - max(0, dy))
                sx_src = slice(max(0, -dx), sw - max(0, dx))
                sy_dst = slice(max(0, dy), sh - max(0, -dy))
                sx_dst = slice(max(0, dx), sw - max(0, -dx))
                shifted[sy_dst, sx_dst] = lbl_match[sy_src, sx_src]
                dilated |= shifted

        cw = maxx - minx + 1
        ch = maxy - miny + 1
        full_mask = np.repeat(np.repeat(dilated, ds, axis=0), ds, axis=1)[:h, :w]
        crop_mask = full_mask[miny : maxy + 1, minx : maxx + 1] & (alpha[miny : maxy + 1, minx : maxx + 1] > 4)
        out_arr = np.zeros((ch, cw, 4), dtype=np.uint8)
        out_arr[crop_mask] = arr[miny : maxy + 1, minx : maxx + 1][crop_mask]
        out_arr = trim_rgba_frame(out_arr, alpha_thr=16)

        if split_counts[i] > 1:
            frames_rgba.extend(split_wide_component_seam(out_arr, split_counts[i]))
        else:
            frames_rgba.append(out_arr)

    return frames_rgba if len(frames_rgba) == expected_count else None


def extract_sheet_frames(
    im: Image.Image, expected_count: int, force_cc: bool = False
) -> list[np.ndarray]:
    im_rgba = remove_solid_bg_if_needed(im)
    arr = np.array(im_rgba)
    alpha = arr[:, :, 3]
    h, w = alpha.shape

    if force_cc:
        cc = extract_connected_frames(arr, expected_count)
        if cc is not None:
            return cc

    col_opaque = (alpha > 24).sum(axis=0) >= 3
    min_seg_w = max(10, w * 0.02)
    ranges: list[tuple[int, int]] = []
    in_seg = False
    sx0 = 0
    for x in range(w):
        if col_opaque[x] and not in_seg:
            in_seg = True
            sx0 = x
        elif not col_opaque[x] and in_seg:
            in_seg = False
            if x - sx0 >= min_seg_w:
                ranges.append((sx0, x))
    if in_seg and w - sx0 >= min_seg_w:
        ranges.append((sx0, w))

    if len(ranges) != expected_count:
        cc = extract_connected_frames(arr, expected_count)
        if cc is not None:
            return cc
        return split_wide_component_seam(arr, expected_count)

    frames_rgba: list[np.ndarray] = []
    for sx, ex in ranges:
        sub = alpha[:, sx:ex] > 24
        ys, xs = np.where(sub)
        if len(xs) == 0:
            frames_rgba.append(arr[:, sx:ex])
        else:
            minx, maxx = int(sx + xs.min()), int(sx + xs.max())
            miny, maxy = int(ys.min()), int(ys.max())
            frames_rgba.append(arr[miny : maxy + 1, minx : maxx + 1])
    return frames_rgba


def process_single_sprite(rel_path: str, max_height: int) -> tuple[Image.Image, list[Any]]:
    im = remove_solid_bg_if_needed(Image.open(RAW_DIR / rel_path))
    arr = np.array(im)
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 16)
    if len(xs) > 0:
        arr = arr[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    cropped = Image.fromarray(arr, mode="RGBA")

    if cropped.height > max_height:
        scale = max_height / cropped.height
        nw = max(1, round(cropped.width * scale))
        nh = max_height
        cropped = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    pad = 2
    out = Image.new("RGBA", (cropped.width + pad * 2, cropped.height + pad * 2), (0, 0, 0, 0))
    out.paste(cropped, (pad, pad))
    w, h = out.size
    return out, [0, 0, w, h, round(w * 0.5, 1), h - 3]


def main() -> None:
    if not RAW_DIR.exists():
        raise FileNotFoundError(f"Missing master assets directory: {RAW_DIR}")

    sprites_data: dict[str, Any] = {}

    # 1. Scene backgrounds (1920x1080 RGB)
    for rel in ["scenes/bg.webp", "scenes/bg_town.webp"]:
        im = Image.open(RAW_DIR / rel).convert("RGB").resize((1920, 1080), Image.Resampling.LANCZOS)
        out_path = OUT_DIR / rel
        ensure_parent(out_path)
        im.save(out_path, format="WEBP", quality=86, method=6)

    # 2. Scene foreground occlusion layers (1920x1080 RGBA)
    for rel in [
        "scenes/fg_bush.webp",
        "scenes/fg_fence.webp",
        "scenes/fg_signpost.webp",
        "scenes/fg_town_well.webp",
    ]:
        im = Image.open(RAW_DIR / rel).convert("RGBA").resize((1920, 1080), Image.Resampling.LANCZOS)
        out_path = OUT_DIR / rel
        ensure_parent(out_path)
        im.save(out_path, format="WEBP", quality=86, alpha_quality=94, method=6)

    # 3. Core + optional character/entity sprite sheets
    # (key, rel_path, expected_count, target_h, centroid_band, force_cc, required, scale_mode)
    sheet_specs = [
        # Astra
        ("walk_side",         "character/walk_side.webp",            6, 420, (0.15, 0.60), False, True,  "median"),
        ("walk_front",        "character/walk_front.webp",           6, 420, (0.15, 0.60), False, True,  "median"),
        ("walk_back",         "character/walk_back.webp",            6, 420, (0.15, 0.60), False, True,  "median"),
        ("walk_diag_front",   "character/walk_diag_front.webp",      6, 420, (0.15, 0.60), False, True,  "median"),
        ("walk_diag_back",    "character/walk_diag_back.webp",       6, 420, (0.15, 0.60), False, True,  "median"),
        ("idle_sheet",        "character/idle_sheet.webp",           4, 420, (0.15, 0.60), False, True,  "median"),
        ("attack_side",       "character/attack_side.webp",          6, 380, (0.55, 0.95), True,  True,  "median"),
        ("astra_action_gather", "character/action_gather.webp",      4, 420, (0.35, 0.85), False, False, "max"),
        ("astra_action_drink",  "character/action_drink.webp",       4, 420, (0.20, 0.65), False, False, "median"),
        ("astra_action_jump",   "character/action_jump.webp",        4, 420, (0.20, 0.65), False, False, "median"),
        # Slime
        ("slime_sheet",       "entities/slime_sheet.webp",           4, 200, (0.15, 0.60), False, True,  "median"),
        # Lina (8-dir + actions)
        ("lina_walk_side",       "entities/lina/walk_side.webp",       6, 410, (0.20, 0.65), False, False, "median"),
        ("lina_walk_front",      "entities/lina/walk_front.webp",      6, 410, (0.20, 0.65), False, False, "median"),
        ("lina_walk_back",       "entities/lina/walk_back.webp",       6, 410, (0.20, 0.65), False, False, "median"),
        ("lina_walk_diag_front", "entities/lina/walk_diag_front.webp", 6, 410, (0.20, 0.65), False, False, "median"),
        ("lina_walk_diag_back",  "entities/lina/walk_diag_back.webp",  6, 410, (0.20, 0.65), False, False, "median"),
        ("lina_idle_sheet",      "entities/lina/idle_sheet.webp",      4, 410, (0.20, 0.65), False, False, "median"),
        ("lina_action_gather",   "entities/lina/action_gather.webp",   6, 410, (0.35, 0.85), True,  False, "max"),
        ("lina_action_talk",     "entities/lina/action_talk.webp",     4, 410, (0.25, 0.70), False, False, "median"),
        # Horn (8-dir + actions)
        ("horn_walk_side",       "entities/horn/walk_side.webp",       6, 430, (0.20, 0.65), False, False, "median"),
        ("horn_walk_front",      "entities/horn/walk_front.webp",      6, 430, (0.20, 0.65), False, False, "median"),
        ("horn_walk_back",       "entities/horn/walk_back.webp",       6, 430, (0.20, 0.65), False, False, "median"),
        ("horn_walk_diag_front", "entities/horn/walk_diag_front.webp", 6, 430, (0.20, 0.65), False, False, "median"),
        ("horn_walk_diag_back",  "entities/horn/walk_diag_back.webp",  6, 430, (0.20, 0.65), False, False, "median"),
        ("horn_idle_sheet",      "entities/horn/idle_sheet.webp",      4, 430, (0.20, 0.65), False, False, "median"),
        ("horn_action_tend",     "entities/horn/action_tend.webp",     6, 430, (0.25, 0.70), False, False, "median"),
        ("horn_action_talk",     "entities/horn/action_talk.webp",     4, 430, (0.25, 0.70), False, False, "median"),
    ]

    for key, rel, count, target_h, band, force_cc, required, scale_mode in sheet_specs:
        src_path = RAW_DIR / rel
        if not src_path.exists():
            if required:
                raise FileNotFoundError(f"Required sheet missing: {src_path}")
            continue
        im = Image.open(src_path)
        frames = extract_sheet_frames(im, count, force_cc=force_cc)
        strip, meta = pack_frames_to_strip(frames, target_h, band, scale_mode=scale_mode)
        out_path = OUT_DIR / rel
        ensure_parent(out_path)
        strip.save(out_path, format="WEBP", quality=88, alpha_quality=95, method=6)
        sprites_data[key] = meta
        save_qa_preview(key, strip, meta)

    # 4. Single sprites
    single_specs = [
        ("npc_herbalist", "entities/npc_herbalist.webp", 440),
        ("npc_merchant",  "entities/npc_merchant.webp",  440),
        ("portrait_astra","character/portrait_astra.webp", 512),
        ("item_windflower","items/item_windflower.webp",  240),
        ("item_potion",   "items/item_potion.webp",      160),
    ]
    for key, rel, max_h in single_specs:
        img_out, meta = process_single_sprite(rel, max_h)
        out_path = OUT_DIR / rel
        ensure_parent(out_path)
        img_out.save(out_path, format="WEBP", quality=88, alpha_quality=95, method=6)
        sprites_data[key] = meta

    # 5. Write JSON and JS module metadata
    ensure_parent(JSON_OUT)
    JSON_OUT.write_text(json.dumps(sprites_data, indent=2), encoding="utf-8")

    ensure_parent(JS_OUT)
    js_content = (
        "// Auto-generated by scripts/optimize_assets.py — do not edit manually.\n"
        f"export const SPRITES_DATA = {json.dumps(sprites_data, separators=(',', ':'))};\n"
    )
    JS_OUT.write_text(js_content, encoding="utf-8")

    total_bytes = 0
    for root, _, files in os.walk(OUT_DIR):
        for f in sorted(files):
            if f.endswith(".webp"):
                fp = Path(root) / f
                sz = fp.stat().st_size
                total_bytes += sz
                im = Image.open(fp)
                print(f"{fp.relative_to(ROOT).as_posix():44s} {im.size[0]:4d}x{im.size[1]:<4d} {sz/1024:6.1f} KB")
    print(f"Total optimized WebP size: {total_bytes / (1024 * 1024):.2f} MB | sheets={len(sprites_data)}")


if __name__ == "__main__":
    main()
