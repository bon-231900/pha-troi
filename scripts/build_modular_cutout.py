# -*- coding: utf-8 -*-
"""Build the Stage 2 6-piece Modular Cutout bundle for skin_default.

Pure Python + Pillow (no ML dependencies or NumPy required).
Outputs under frontend/public/assets/art/skins/skin_default/:
  - cutout_atlas.webp      (RGBA sprite atlas with 8 cleanly separated parts)
  - cutout_normal.webp     (Laigter-compatible tangent-space Normal Map)
  - cutout_manifest.json   (atlas dimensions, normalMap, pivot ratios, offsets, scales)
"""

from __future__ import annotations

import json
import math
from collections import deque
from pathlib import Path
from typing import Dict, Tuple

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ART_DIR = ROOT / "frontend" / "public" / "assets" / "art"
OUT_DIR = ART_DIR / "skins" / "skin_default"

BODY_PATH = ART_DIR / "demo_body.webp"
ARM_PATH = ART_DIR / "demo_arm.webp"
HAMMER_ICON_PATH = ART_DIR / "items" / "item_hammer.webp"
HAMMER_CELESTIAL_PATH = ART_DIR / "items" / "item_hammer_celestial.webp"

# Canonical relative scales so all parts share 1:1 texel density in the atlas.
# demo_body is 499x1066; 0.72x yields ~760px tall hero (>2x crisp for 360x480 stage).
BODY_SCALE = 0.72
# demo_arm is 883x874; 0.30x aligns shoulder & hand proportions cleanly to 0.72x body.
ARM_SCALE = 0.30


def clamp_byte(val: float) -> int:
    return 0 if val < 0 else (255 if val > 255 else int(round(val)))


def keep_largest_component(im: Image.Image, alpha_thresh: int = 16) -> Image.Image:
    """Keep only the largest 8-connected alpha component to eliminate stray specks."""
    w, h = im.size
    px = im.load()
    visited = [[False] * w for _ in range(h)]
    best: list[Tuple[int, int]] = []

    for y0 in range(h):
        for x0 in range(w):
            if not visited[y0][x0] and px[x0, y0][3] > alpha_thresh:
                comp: list[Tuple[int, int]] = []
                q = deque([(x0, y0)])
                visited[y0][x0] = True
                while q:
                    x, y = q.popleft()
                    comp.append((x, y))
                    for dx, dy in (
                        (1, 0), (-1, 0), (0, 1), (0, -1),
                        (1, 1), (-1, 1), (1, -1), (-1, -1),
                    ):
                        nx, ny = x + dx, y + dy
                        if (
                            0 <= nx < w
                            and 0 <= ny < h
                            and not visited[ny][nx]
                            and px[nx, ny][3] > alpha_thresh
                        ):
                            visited[ny][nx] = True
                            q.append((nx, ny))
                if len(comp) > len(best):
                    best = comp

    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
    for x, y in best:
        opx[x, y] = px[x, y]
    return out


def crop_with_pivot(
    im: Image.Image, raw_pivot_x: float, raw_pivot_y: float, pad: int = 2
) -> Tuple[Image.Image, float, float]:
    """Crop image to non-empty bbox (+pad) and return normalized pivot (0..1)."""
    bbox = im.getbbox()
    if bbox is None:
        raise ValueError("Cannot crop completely transparent image")
    x0 = max(0, bbox[0] - pad)
    y0 = max(0, bbox[1] - pad)
    x1 = min(im.width, bbox[2] + pad)
    y1 = min(im.height, bbox[3] + pad)
    cropped = im.crop((x0, y0, x1, y1))
    px = (raw_pivot_x - x0) / max(1, cropped.width)
    py = (raw_pivot_y - y0) / max(1, cropped.height)
    return cropped, round(px, 4), round(py, 4)


def resize_part(
    im: Image.Image, scale: float, pivot_ratio_x: float, pivot_ratio_y: float
) -> Tuple[Image.Image, float, float]:
    """Resize part cleanly with LANCZOS while preserving exact pivot ratios."""
    nw = max(1, int(round(im.width * scale)))
    nh = max(1, int(round(im.height * scale)))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    return resized, pivot_ratio_x, pivot_ratio_y


def build_shadow(width: int = 240, height: int = 68) -> Image.Image:
    """Create a soft radial-falloff elliptical ground contact shadow."""
    shadow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    px = shadow.load()
    cx = (width - 1) * 0.5
    cy = (height - 1) * 0.5
    rx = width * 0.46
    ry = height * 0.44

    for y in range(height):
        dy = (y - cy) / ry
        dy2 = dy * dy
        for x in range(width):
            dx = (x - cx) / rx
            d = math.sqrt(dx * dx + dy2)
            if d < 1.0:
                falloff = (1.0 - d * d) ** 1.85
                alpha = int(round(185 * falloff))
                px[x, y] = (6, 9, 16, alpha)
    return shadow


def extract_head(body: Image.Image) -> Tuple[Image.Image, float, float, Tuple[float, float]]:
    """Extract head, face, neck, and trailing white hair anchored at neck pivot."""
    bw, bh = body.size
    bpx = body.load()
    head = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    hpx = head.load()

    for y in range(0, 235):
        for x in range(100, 400):
            r, g, b, a = bpx[x, y]
            if a < 10:
                continue
            mx, mn = max(r, g, b), min(r, g, b)
            is_silver = mx > 115 and (mx - mn) < 38
            if x < 192:
                if y < 185 and (is_silver or (mx < 90 and y < 168)):
                    hpx[x, y] = (r, g, b, a)
            elif x < 268:
                ycut = 162 - (x - 192) * (15.0 / 76.0)
                if y <= ycut:
                    hpx[x, y] = (r, g, b, a)
            elif x < 312:
                ycut = 147 + (x - 268) * (32.0 / 44.0)
                if y <= ycut:
                    hpx[x, y] = (r, g, b, a)
                elif y <= ycut + 5:
                    hpx[x, y] = (r, g, b, int(a * (1.0 - (y - ycut) / 5.0)))
            elif x < 350:
                ycut = 179 - (x - 312) * (14.0 / 38.0)
                if y <= ycut:
                    hpx[x, y] = (r, g, b, a)
                elif y <= ycut + 5:
                    hpx[x, y] = (r, g, b, int(a * (1.0 - (y - ycut) / 5.0)))
            else:
                if y <= 165 or (y <= 198 and (r - b) < 28 and mx > 115):
                    hpx[x, y] = (r, g, b, a)

    head = keep_largest_component(head)
    neck_raw = (314.0, 156.0)
    cropped, px, py = crop_with_pivot(head, *neck_raw)
    scaled, px, py = resize_part(cropped, BODY_SCALE, px, py)
    return scaled, px, py, neck_raw


def extract_back_cape(body: Image.Image) -> Tuple[Image.Image, float, float, Tuple[float, float]]:
    """Extract flowing lower-back robe/cape silhouette anchored behind upper back."""
    bw, bh = body.size
    bpx = body.load()
    cape = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    cpx = cape.load()

    for y in range(250, 965):
        for x in range(0, 232):
            r, g, b, a = bpx[x, y]
            if a < 15:
                continue
            mx, mn = max(r, g, b), min(r, g, b)
            # Strip white hair strands & stray hair ink lines in upper-left
            if y < 445 and x < 175 and (mx > 105 or x < 108):
                continue
            x_max = 220 if y < 520 else (220 - (y - 520) * (120.0 / 440.0))
            if x > x_max:
                continue
            # Convert white inner sleeve cuff into crimson silk fold
            if 112 <= x <= 220 and 402 <= y <= 575 and mx > 110 and (mx - mn) < 42:
                shade = max(62, min(102, int(68 + 20 * math.sin((y - 400) * 0.04))))
                cpx[x, y] = (shade, int(shade * 0.25), int(shade * 0.28), a)
            elif y > 690 and x > 135 and mx > 145 and (mx - mn) < 30:
                continue
            else:
                cpx[x, y] = (r, g, b, a)

    # Smooth upper cloak extension behind torso shoulder
    cdraw = ImageDraw.Draw(cape)
    cdraw.polygon([(145, 275), (220, 228), (220, 330), (110, 320)], fill=(30, 27, 30, 255))
    for y in range(255, 340):
        for x in range(70, 220):
            r, g, b, a = bpx[x, y]
            mx, mn = max(r, g, b), min(r, g, b)
            if a > 20 and not (mx > 115 and (mx - mn) < 40):
                cpx[x, y] = (r, g, b, a)

    cape = keep_largest_component(cape)
    cape_attach_raw = (205.0, 275.0)
    cropped, px, py = crop_with_pivot(cape, *cape_attach_raw)
    scaled, px, py = resize_part(cropped, BODY_SCALE, px, py)
    return scaled, px, py, cape_attach_raw


def extract_torso(body: Image.Image) -> Tuple[Image.Image, float, float, Tuple[float, float]]:
    """Extract clean torso & stance legs anchored at foot contact pivot."""
    bw, bh = body.size
    torso = body.copy()
    tpx = torso.load()

    # Clear head above collar
    for y in range(0, 210):
        for x in range(0, bw):
            if x < 188:
                tpx[x, y] = (0, 0, 0, 0)
            else:
                if x < 265:
                    ycut = 162 - (x - 188) * (12.0 / 77.0)
                elif x < 312:
                    ycut = 150 + (x - 265) * (20.0 / 47.0)
                elif x < 350:
                    ycut = 170 - (x - 312) * (16.0 / 38.0)
                else:
                    ycut = 154 + (x - 350) * (16.0 / 45.0)
                if y < ycut:
                    tpx[x, y] = (0, 0, 0, 0)

    # Clean left torso contour (remove hanging sleeve & cape tail cleanly)
    for y in range(160, bh):
        if y < 235:
            x_left = 186 + (y - 160) * (36.0 / 75.0)
        elif y < 370:
            x_left = 222 + (y - 235) * (24.0 / 135.0)
        elif y < 465:
            x_left = 246 - (y - 370) * (34.0 / 95.0)
        elif y < 580:
            x_left = 212 - (y - 465) * (40.0 / 115.0)
        elif y < 890:
            x_left = 172 - (y - 580) * (35.0 / 310.0)
        else:
            x_left = 140
        ix = int(x_left)
        for x in range(0, ix):
            tpx[x, y] = (0, 0, 0, 0)
        if 235 <= y < 780 and ix + 2 < bw and tpx[ix + 2, y][3] > 128:
            tpx[ix, y] = (22, 20, 24, 255)
            tpx[ix + 1, y] = (30, 28, 32, 255)

    # Remove residual white hair slivers behind shoulder / armpit
    for y in range(145, 365):
        for x in range(186, 265):
            r, g, b, a = tpx[x, y]
            if a > 10 and max(r, g, b) > 120 and (max(r, g, b) - min(r, g, b)) < 38 and (x < 252 or y > 175):
                tpx[x, y] = (32, 30, 34, 255) if (y > 220 and x > 215) else (0, 0, 0, 0)

    # Detect and cleanly paint out the hip-resting right hand & fingertips (y=368..448)
    hand_mask = [[False] * bw for _ in range(bh)]
    for y in range(368, 448):
        for x in range(230, 316):
            if y >= 434 and 276 <= x <= 298:
                continue  # preserve jade tassel cord
            r, g, b, a = tpx[x, y]
            if a < 10:
                continue
            if r > 135 and g > 100 and b > 75 and (r - b) > 16 and not (g > r):
                hand_mask[y][x] = True

    hand_dil = [[False] * bw for _ in range(bh)]
    for y in range(368, 448):
        for x in range(230, 316):
            if hand_mask[y][x]:
                for dy in range(-3, 4):
                    for dx in range(-3, 4):
                        nx, ny = x + dx, y + dy
                        if 230 <= nx < 316 and 368 <= ny < 448:
                            if ny >= 434 and 276 <= nx <= 298:
                                continue
                            hand_dil[ny][nx] = True

    for y in range(368, 448):
        for x in range(230, 316):
            if not hand_dil[y][x]:
                continue
            if y <= 386 and x >= 244:
                v = int(214 - 10 * math.sin((y - 368) * 0.25))
                tpx[x, y] = (v - 4, v, v + 4, 255) if y < 383 else (68, 56, 44, 255)
            elif y <= 394 and x >= 254:
                tpx[x, y] = (54, 44, 36, 255) if y <= 391 else (28, 25, 26, 255)
            else:
                v = int(31 + 4 * math.sin((x - 230) * 0.16) + 2 * math.cos((y - 394) * 0.18))
                tpx[x, y] = (v, v - 2, v + 2, 255)

    torso = keep_largest_component(torso)
    foot_raw = (314.0, 1046.0)
    cropped, px, py = crop_with_pivot(torso, *foot_raw)
    scaled, px, py = resize_part(cropped, BODY_SCALE, px, py)
    return scaled, px, py, foot_raw


def extract_arm_and_base_head(
    arm: Image.Image,
) -> Tuple[Image.Image, float, float, Tuple[float, float], Image.Image, float, float]:
    """Split demo_arm into hammer_arm (with handle up to collar) & raw weapon head."""
    aw, ah = arm.size
    apx = arm.load()
    arm_only = arm.copy()
    arm_px = arm_only.load()
    head_only = Image.new("RGBA", (aw, ah), (0, 0, 0, 0))
    head_px = head_only.load()

    # Plane perpendicular to handle axis (0.83, 0.55) at socket collar (562, 560)
    for y in range(430, ah):
        for x in range(480, aw):
            d = (x - 562) * 0.83 + (y - 560) * 0.55
            if d > 0:
                if d < 3.0:
                    t = d / 3.0
                    r, g, b, a = apx[x, y]
                    head_px[x, y] = (r, g, b, int(a * t))
                    arm_px[x, y] = (r, g, b, int(a * (1.0 - t)))
                else:
                    head_px[x, y] = apx[x, y]
                    arm_px[x, y] = (0, 0, 0, 0)

    arm_only = keep_largest_component(arm_only)
    shoulder_raw = (68.0, 96.0)
    socket_raw = (552.0, 554.0)
    arm_crop, apx_r, apy_r = crop_with_pivot(arm_only, *shoulder_raw)
    arm_scaled, apx_r, apy_r = resize_part(arm_crop, ARM_SCALE, apx_r, apy_r)

    socket_offset = (
        (socket_raw[0] - shoulder_raw[0]) * ARM_SCALE,
        (socket_raw[1] - shoulder_raw[1]) * ARM_SCALE,
    )

    head_only = keep_largest_component(head_only)
    head_crop, hpx_r, hpy_r = crop_with_pivot(head_only, *socket_raw, pad=12)
    return arm_scaled, apx_r, apy_r, socket_offset, head_crop, hpx_r, hpy_r


def add_arcane_glow(im: Image.Image, glow_rgb: Tuple[int, int, int], blur: float, strength: float) -> Image.Image:
    """Wrap an RGBA sprite in a crisp soft additive-style arcane outer glow."""
    alpha = im.split()[3]
    gmask = alpha.filter(ImageFilter.GaussianBlur(blur))
    gpx = gmask.load()
    for y in range(gmask.height):
        for x in range(gmask.width):
            gpx[x, y] = clamp_byte(gpx[x, y] * strength)
    glow = Image.new("RGBA", im.size, (*glow_rgb, 255))
    glow.putalpha(gmask)
    glow.alpha_composite(im)
    return glow


def build_weapon_tiers(
    base_head_raw: Image.Image, base_px: float, base_py: float
) -> Dict[str, Tuple[Image.Image, float, float]]:
    """Create weapon_tier_1 (Iron), weapon_tier_2 (Thunder Jade), weapon_tier_3 (Celestial Gold)."""
    # ---- Tier 1: Forged Iron ----
    t1 = base_head_raw.copy()
    t1px = t1.load()
    for y in range(t1.height):
        for x in range(t1.width):
            r, g, b, a = t1px[x, y]
            if a < 10:
                continue
            if b > r + 24 and g > 125:
                lum = int(r * 0.4 + g * 0.4 + b * 0.2)
                val = max(45, min(115, lum))
                t1px[x, y] = (val, val + 3, val + 8, a)
            elif r > b + 35 and r > 120:
                lum = int(r * 0.55 + g * 0.35 + b * 0.1)
                val = max(65, min(145, int(lum * 0.65)))
                t1px[x, y] = (val, val + 2, val + 6, a)
            else:
                lum = int((r * 0.3 + g * 0.55 + b * 0.15) * 0.88)
                t1px[x, y] = (
                    clamp_byte(r * 0.5 + lum * 0.5),
                    clamp_byte(g * 0.5 + lum * 0.5),
                    clamp_byte(b * 0.5 + lum * 0.55),
                    a,
                )
    t1_scaled, t1_px, t1_py = resize_part(t1, ARM_SCALE, base_px, base_py)

    # ---- Tier 2: Thunder Jade ----
    t2 = base_head_raw.copy()
    t2px = t2.load()
    for y in range(t2.height):
        for x in range(t2.width):
            r, g, b, a = t2px[x, y]
            if a < 10:
                continue
            if b > r + 18 and g > 110:
                t2px[x, y] = (
                    clamp_byte(r * 0.65 + 20),
                    clamp_byte(g * 1.12 + 25),
                    clamp_byte(b * 0.82 + 15),
                    a,
                )
    t2 = add_arcane_glow(t2, (46, 232, 182), blur=6.0, strength=0.48)
    t2_scaled, t2_px, t2_py = resize_part(t2, ARM_SCALE, base_px, base_py)

    # ---- Tier 3: Celestial Gold ----
    ihc = Image.open(HAMMER_CELESTIAL_PATH).convert("RGBA")
    cw, ch = ihc.size
    cpx = ihc.load()
    visited = [[False] * cw for _ in range(ch)]
    bg = [[False] * cw for _ in range(ch)]
    q = deque()
    for x in range(cw):
        q.append((x, 0))
        q.append((x, ch - 1))
    for y in range(ch):
        q.append((0, y))
        q.append((cw - 1, y))

    while q:
        x, y = q.popleft()
        if visited[y][x]:
            continue
        visited[y][x] = True
        r, g, b, _ = cpx[x, y]
        if r < 75 and g < 105 and (r + g + b) < 235:
            bg[y][x] = True
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < cw and 0 <= ny < ch and not visited[ny][nx]:
                    q.append((nx, ny))

    alpha = Image.new("L", (cw, ch), 255)
    al = alpha.load()
    for y in range(ch):
        for x in range(cw):
            if bg[y][x]:
                al[x, y] = 0
    alpha = alpha.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    ihc.putalpha(alpha)

    ihc_px = ihc.load()
    for y in range(ch):
        for x in range(cw):
            d = (x - 275) * 0.594 + (y - 252) * (-0.804)
            if d < -6:
                ihc_px[x, y] = (0, 0, 0, 0)
            elif d < 4:
                r, g, b, a = ihc_px[x, y]
                ihc_px[x, y] = (r, g, b, int(a * (d + 6) / 10.0))

    ihc = keep_largest_component(ihc, alpha_thresh=32)
    ihc_px = ihc.load()
    for y in range(ch):
        for x in range(cw):
            r, g, b, a = ihc_px[x, y]
            if a < 10:
                continue
            if b > r + 8:
                lum = max(r, g, b)
                nr = clamp_byte(lum * 1.05 + 35)
                ng = clamp_byte(lum * 0.84 + 20)
                nb = clamp_byte(r * 0.65 + (lum - 180) * 0.6 if lum > 180 else r * 0.55)
                ihc_px[x, y] = (nr, ng, nb, a)

    if HAMMER_ICON_PATH.exists():
        icon = Image.open(HAMMER_ICON_PATH).convert("RGBA")
        icon_crop = icon.crop((115, 50, 210, 145)).resize((72, 72), Image.Resampling.LANCZOS)
        ipx = icon_crop.load()
        for y in range(72):
            for x in range(72):
                r, g, b, a = ipx[x, y]
                if r > 170 and g > 120 and r > b + 40:
                    dx = (x - 36) / 36.0
                    dy = (y - 36) / 36.0
                    rad = max(0.0, 1.0 - math.sqrt(dx * dx + dy * dy))
                    ipx[x, y] = (r, g, b, int(a * 0.25 * rad))
                else:
                    ipx[x, y] = (0, 0, 0, 0)
        ihc.alpha_composite(icon_crop, (280, 160))

    # Collar attachment socket on ihc (aligned directly over handle tip)
    cx_orig, cy_orig = 278.0, 245.0
    angle_deg = -86.5
    rot3 = ihc.rotate(angle_deg, resample=Image.Resampling.BICUBIC, expand=True)
    rad = math.radians(-angle_deg)
    dx = cx_orig - cw * 0.5
    dy = cy_orig - ch * 0.5
    rx = dx * math.cos(rad) - dy * math.sin(rad) + rot3.width * 0.5
    ry = dx * math.sin(rad) + dy * math.cos(rad) + rot3.height * 0.5

    rot3_crop, r3px, r3py = crop_with_pivot(rot3, rx, ry, pad=12)
    rot3_crop = add_arcane_glow(rot3_crop, (255, 205, 55), blur=7.0, strength=0.52)

    target_w = t2_scaled.width * 1.12
    scale3 = target_w / max(1, rot3_crop.width)
    t3_scaled, t3_px, t3_py = resize_part(
        rot3_crop, scale3, round(r3px - 0.04, 4), round(r3py - 0.06, 4)
    )

    return {
        "weapon_tier_1": (t1_scaled, t1_px, t1_py),
        "weapon_tier_2": (t2_scaled, t2_px, t2_py),
        "weapon_tier_3": (t3_scaled, t3_px, t3_py),
    }


def generate_normal_map(
    atlas: Image.Image, flat_rect: Tuple[int, int, int, int]
) -> Image.Image:
    """Generate a Laigter-compatible tangent-space Normal Map via Sobel gradients.

    RGB = [nx*0.5 + 0.5, ny*0.5 + 0.5, nz*0.5 + 0.5]
    Outside alpha (and inside shadow flat_rect): flat (128, 128, 255).
    """
    w, h = atlas.size
    alpha = atlas.split()[3]
    luma = atlas.convert("L")

    bevel_near = alpha.filter(ImageFilter.GaussianBlur(3.2))
    bevel_far = alpha.filter(ImageFilter.GaussianBlur(9.5))
    detail = luma.filter(ImageFilter.GaussianBlur(1.1))

    apx = alpha.load()
    bn_px = bevel_near.load()
    bf_px = bevel_far.load()
    dt_px = detail.load()

    height = [[0.0] * w for _ in range(h)]
    fx0, fy0, fx1, fy1 = flat_rect
    for y in range(h):
        for x in range(w):
            a = apx[x, y]
            if a <= 4 or (fx0 <= x < fx1 and fy0 <= y < fy1):
                continue
            a_norm = a / 255.0
            bevel = (0.55 * bn_px[x, y] + 0.45 * bf_px[x, y]) / 255.0
            lum = dt_px[x, y] / 255.0
            height[y][x] = (0.62 * bevel + 0.38 * lum) * a_norm

    normal_img = Image.new("RGB", (w, h), (128, 128, 255))
    npx = normal_img.load()
    strength = 2.6

    for y in range(1, h - 1):
        row_m = height[y - 1]
        row_0 = height[y]
        row_p = height[y + 1]
        for x in range(1, w - 1):
            a = apx[x, y]
            if a <= 4 or (fx0 <= x < fx1 and fy0 <= y < fy1):
                continue
            gx = (
                -row_m[x - 1] + row_m[x + 1]
                - 2.0 * row_0[x - 1] + 2.0 * row_0[x + 1]
                - row_p[x - 1] + row_p[x + 1]
            )
            gy = (
                -row_m[x - 1] - 2.0 * row_m[x] - row_m[x + 1]
                + row_p[x - 1] + 2.0 * row_p[x] + row_p[x + 1]
            )
            nx = -gx * strength
            ny = gy * strength
            nz = 1.0
            inv_len = 1.0 / math.sqrt(nx * nx + ny * ny + nz * nz)
            nx *= inv_len
            ny *= inv_len
            nz *= inv_len
            npx[x, y] = (
                clamp_byte((nx * 0.5 + 0.5) * 255.0),
                clamp_byte((ny * 0.5 + 0.5) * 255.0),
                clamp_byte((nz * 0.5 + 0.5) * 255.0),
            )

    return normal_img


def pack_shelf(
    parts: Dict[str, Image.Image], padding: int = 16
) -> Tuple[int, int, Dict[str, Tuple[int, int]]]:
    """Pack parts cleanly into a power-of-two RGBA atlas using shelf packing."""
    ordered = sorted(parts.items(), key=lambda kv: kv[1].height, reverse=True)
    for atlas_w, atlas_h in ((1024, 1024), (1024, 1280), (1280, 1280), (1536, 1536)):
        x = padding
        y = padding
        row_h = 0
        placements: Dict[str, Tuple[int, int]] = {}
        ok = True
        for name, im in ordered:
            if x + im.width + padding > atlas_w:
                x = padding
                y += row_h + padding
                row_h = 0
            if y + im.height + padding > atlas_h:
                ok = False
                break
            placements[name] = (x, y)
            x += im.width + padding
            row_h = max(row_h, im.height)
        if ok:
            return atlas_w, atlas_h, placements
    raise RuntimeError("Parts did not fit inside maximum atlas dimensions")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    body = Image.open(BODY_PATH).convert("RGBA")
    arm = Image.open(ARM_PATH).convert("RGBA")

    shadow_im = build_shadow(240, 68)
    cape_im, cape_px, cape_py, cape_raw = extract_back_cape(body)
    torso_im, torso_px, torso_py, foot_raw = extract_torso(body)
    head_im, head_px, head_py, neck_raw = extract_head(body)
    arm_im, arm_px, arm_py, socket_offset, base_head_raw, bh_px, bh_py = extract_arm_and_base_head(arm)
    weapons = build_weapon_tiers(base_head_raw, bh_px, bh_py)

    part_images: Dict[str, Image.Image] = {
        "shadow": shadow_im,
        "back_cape": cape_im,
        "torso": torso_im,
        "head": head_im,
        "hammer_arm": arm_im,
        "weapon_tier_1": weapons["weapon_tier_1"][0],
        "weapon_tier_2": weapons["weapon_tier_2"][0],
        "weapon_tier_3": weapons["weapon_tier_3"][0],
    }

    atlas_w, atlas_h, placements = pack_shelf(part_images, padding=16)
    atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    for name, im in part_images.items():
        atlas.alpha_composite(im, placements[name])

    sx, sy = placements["shadow"]
    shadow_rect = (sx, sy, sx + shadow_im.width, sy + shadow_im.height)
    normal_map = generate_normal_map(atlas, shadow_rect)

    atlas_path = OUT_DIR / "cutout_atlas.webp"
    normal_path = OUT_DIR / "cutout_normal.webp"
    manifest_path = OUT_DIR / "cutout_manifest.json"

    atlas.save(atlas_path, "WEBP", lossless=True, method=6)
    normal_map.save(normal_path, "WEBP", lossless=True, method=6)

    shoulder_raw = (212.0, 198.0)
    regions = {
        "shadow": {
            "x": placements["shadow"][0],
            "y": placements["shadow"][1],
            "w": shadow_im.width,
            "h": shadow_im.height,
            "pivotX": 0.5,
            "pivotY": 0.5,
            "scale": 1.0,
            "offsetX": 0.0,
            "offsetY": 4.0,
            "parent": "root",
            "zIndex": 0,
        },
        "back_cape": {
            "x": placements["back_cape"][0],
            "y": placements["back_cape"][1],
            "w": cape_im.width,
            "h": cape_im.height,
            "pivotX": cape_px,
            "pivotY": cape_py,
            "scale": 1.0,
            "offsetX": round((cape_raw[0] - foot_raw[0]) * BODY_SCALE, 2),
            "offsetY": round((cape_raw[1] - foot_raw[1]) * BODY_SCALE, 2),
            "parent": "torso",
            "zIndex": 1,
        },
        "torso": {
            "x": placements["torso"][0],
            "y": placements["torso"][1],
            "w": torso_im.width,
            "h": torso_im.height,
            "pivotX": torso_px,
            "pivotY": torso_py,
            "scale": 1.0,
            "offsetX": 0.0,
            "offsetY": 0.0,
            "parent": "root",
            "zIndex": 2,
        },
        "head": {
            "x": placements["head"][0],
            "y": placements["head"][1],
            "w": head_im.width,
            "h": head_im.height,
            "pivotX": head_px,
            "pivotY": head_py,
            "scale": 1.0,
            "offsetX": round((neck_raw[0] - foot_raw[0]) * BODY_SCALE, 2),
            "offsetY": round((neck_raw[1] - foot_raw[1]) * BODY_SCALE, 2),
            "parent": "torso",
            "zIndex": 3,
        },
        "hammer_arm": {
            "x": placements["hammer_arm"][0],
            "y": placements["hammer_arm"][1],
            "w": arm_im.width,
            "h": arm_im.height,
            "pivotX": arm_px,
            "pivotY": arm_py,
            "scale": 1.0,
            "offsetX": round((shoulder_raw[0] - foot_raw[0]) * BODY_SCALE, 2),
            "offsetY": round((shoulder_raw[1] - foot_raw[1]) * BODY_SCALE, 2),
            "parent": "torso",
            "zIndex": 4,
            "weaponSocket": {
                "offsetX": round(socket_offset[0], 2),
                "offsetY": round(socket_offset[1], 2),
            },
        },
    }

    tier_accents = {
        "weapon_tier_1": {"tier": 1, "label": "Iron", "accentHex": "#94A3B8"},
        "weapon_tier_2": {"tier": 2, "label": "Thunder Jade", "accentHex": "#2EE8B6"},
        "weapon_tier_3": {"tier": 3, "label": "Celestial Gold", "accentHex": "#FFD700"},
    }
    for key, meta in tier_accents.items():
        wim, wpx, wpy = weapons[key]
        regions[key] = {
            "x": placements[key][0],
            "y": placements[key][1],
            "w": wim.width,
            "h": wim.height,
            "pivotX": wpx,
            "pivotY": wpy,
            "scale": 1.0,
            "offsetX": round(socket_offset[0], 2),
            "offsetY": round(socket_offset[1], 2),
            "parent": "hammer_arm",
            "zIndex": 5,
            "tier": meta["tier"],
            "label": meta["label"],
            "accentHex": meta["accentHex"],
        }

    manifest = {
        "version": 2,
        "skinId": "skin_default",
        "atlas": "cutout_atlas.webp",
        "normalMap": "cutout_normal.webp",
        "width": atlas_w,
        "height": atlas_h,
        "stageReference": {
            "width": 360,
            "height": 480,
            "footAnchorX": 175,
            "footAnchorY": 442,
            "stageScale": 0.43,
        },
        "regions": regions,
    }

    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Built modular cutout bundle in {OUT_DIR}:")
    for p in (atlas_path, normal_path, manifest_path):
        print(f"  - {p.name}: {p.stat().st_size:,} bytes")
    print(f"Atlas size: {atlas_w}x{atlas_h}, Regions: {len(regions)}")


if __name__ == "__main__":
    main()
