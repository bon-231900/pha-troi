"""Pack Peer & Forge Actor sprites and props into a shelf-packed atlas + Sobel normal map."""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ART_DIR = ROOT / "frontend" / "public" / "assets" / "art"
PROPS_DIR = ART_DIR / "props"
OUT_DIR = ART_DIR / "atlases"

PADDING = 2
ATLAS_WIDTH = 2048
SOBEL_STRENGTH = 3.2


@dataclass
class AtlasSprite:
    name: str
    image: Image.Image
    pivot_x: float
    pivot_y: float


def next_power_of_two(value: int) -> int:
    if value <= 1:
        return 1
    return 1 << (value - 1).bit_length()


def trim_with_pivot(
    image: Image.Image, anchor_x: float, anchor_y: float
) -> tuple[Image.Image, float, float]:
    """Crop transparent margins while preserving normalized pivot coordinates."""
    rgba = image.convert("RGBA")
    bbox = rgba.getbbox()
    if bbox is None:
        return rgba, 0.5, 0.5
    bx0, by0, bx1, by1 = bbox
    cropped = rgba.crop(bbox)
    w, h = cropped.size
    pivot_x = round((anchor_x - bx0) / w, 6)
    pivot_y = round((anchor_y - by0) / h, 6)
    return cropped, pivot_x, pivot_y


def generate_golem_core(size: int = 128) -> Image.Image:
    """Render a crisp, faceted arcane construct icon (golem_core) supersampled 2x."""
    s = size * 2
    cx = cy = s // 2

    # Base aura glow
    aura = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    adraw = ImageDraw.Draw(aura)
    adraw.ellipse(
        (cx - 104, cy - 104, cx + 104, cy + 104),
        fill=(14, 165, 233, 52),
    )
    adraw.ellipse(
        (cx - 76, cy - 76, cx + 76, cy + 76),
        fill=(56, 189, 248, 85),
    )
    aura = aura.filter(ImageFilter.GaussianBlur(radius=14))

    canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    canvas.alpha_composite(aura)
    draw = ImageDraw.Draw(canvas)

    # Outer segmented arcane rune ring
    ring_r = 92
    ring_box = (cx - ring_r, cy - ring_r, cx + ring_r, cy + ring_r)
    for start_deg in (18, 108, 198, 288):
        draw.arc(ring_box, start=start_deg, end=start_deg + 64, fill=(56, 189, 248, 235), width=7)
        draw.arc(
            (cx - ring_r + 12, cy - ring_r + 12, cx + ring_r - 12, cy + ring_r - 12),
            start=start_deg + 8,
            end=start_deg + 56,
            fill=(251, 191, 36, 220),
            width=4,
        )

    # Cardinal golden rune nodes on the ring
    for angle_deg in (0, 90, 180, 270):
        rad = math.radians(angle_deg)
        nx = cx + math.cos(rad) * ring_r
        ny = cy + math.sin(rad) * ring_r
        r_node = 8
        draw.polygon(
            [(nx, ny - r_node), (nx + r_node, ny), (nx, ny + r_node), (nx - r_node, ny)],
            fill=(254, 240, 138, 255),
            outline=(217, 119, 6, 255),
        )

    # Central beveled octahedral rune crystal (4 shaded facets for strong Sobel normals)
    top = (cx, cy - 66)
    right = (cx + 46, cy)
    bottom = (cx, cy + 66)
    left = (cx - 46, cy)
    center = (cx, cy)

    # Facets with distinct brightness for crisp 3D bevel relief
    draw.polygon([top, left, center], fill=(224, 242, 254, 255))     # Top-left bright specular
    draw.polygon([top, center, right], fill=(125, 211, 252, 255))    # Top-right mid-light
    draw.polygon([left, bottom, center], fill=(56, 189, 248, 255))   # Bottom-left mid
    draw.polygon([center, bottom, right], fill=(14, 116, 144, 255))  # Bottom-right deep shadow

    # Inner glowing core diamond
    inner_r_x, inner_r_y = 20, 30
    draw.polygon(
        [
            (cx, cy - inner_r_y),
            (cx + inner_r_x, cy),
            (cx, cy + inner_r_y),
            (cx - inner_r_x, cy),
        ],
        fill=(255, 255, 255, 250),
        outline=(56, 189, 248, 255),
    )

    # Outer gold bezel around crystal
    draw.line([top, right, bottom, left, top], fill=(251, 191, 36, 255), width=4)

    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def generate_sobel_normal_map(rgba_img: Image.Image, strength: float = SOBEL_STRENGTH) -> Image.Image:
    """Generate a Laigter-style tangent-space Sobel normal map (+X right, +Y up, +Z out)."""
    arr = np.asarray(rgba_img.convert("RGBA"), dtype=np.float32)
    alpha = arr[:, :, 3] / 255.0
    luminance = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]) / 255.0

    # Combine luminance relief with alpha silhouette bevel, padded by 1px transparent border
    height = (0.75 * luminance + 0.25) * alpha
    padded = np.pad(height, ((1, 1), (1, 1)), mode="constant", constant_values=0.0)

    # 3x3 Sobel gradients
    dx = (
        -padded[:-2, :-2]
        + padded[:-2, 2:]
        - 2.0 * padded[1:-1, :-2]
        + 2.0 * padded[1:-1, 2:]
        - padded[2:, :-2]
        + padded[2:, 2:]
    ) / 8.0
    dy = (
        -padded[:-2, :-2]
        - 2.0 * padded[:-2, 1:-1]
        - padded[:-2, 2:]
        + padded[2:, :-2]
        + 2.0 * padded[2:, 1:-1]
        + padded[2:, 2:]
    ) / 8.0

    nx = -dx * strength
    ny = dy * strength
    nz = np.ones_like(nx)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nx *= inv_len
    ny *= inv_len
    nz *= inv_len

    out = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    opaque_mask = arr[:, :, 3] > 0
    out[:, :, 0] = 128
    out[:, :, 1] = 128
    out[:, :, 2] = 255
    out[:, :, 3] = arr[:, :, 3].astype(np.uint8)

    r = np.clip(np.rint((nx * 0.5 + 0.5) * 255.0), 0, 255).astype(np.uint8)
    g = np.clip(np.rint((ny * 0.5 + 0.5) * 255.0), 0, 255).astype(np.uint8)
    b = np.clip(np.rint((nz * 0.5 + 0.5) * 255.0), 0, 255).astype(np.uint8)

    out[opaque_mask, 0] = r[opaque_mask]
    out[opaque_mask, 1] = g[opaque_mask]
    out[opaque_mask, 2] = b[opaque_mask]

    return Image.fromarray(out, mode="RGBA")


def collect_sprites() -> list[AtlasSprite]:
    sprites: list[AtlasSprite] = []

    # 1. Peer blacksmith 6-frame strip
    peer_path = ART_DIR / "peer_blacksmith_strip.webp"
    peer_sheet = Image.open(peer_path).convert("RGBA")
    peer_fw = peer_sheet.width // 6
    peer_fh = peer_sheet.height
    peer_anchor_x = peer_fw * 0.42
    peer_anchor_y = float(peer_fh)

    for idx in range(6):
        frame = peer_sheet.crop((idx * peer_fw, 0, (idx + 1) * peer_fw, peer_fh))
        trimmed, px, py = trim_with_pivot(frame, peer_anchor_x, peer_anchor_y)
        sprites.append(AtlasSprite(f"peer_f{idx}", trimmed, px, py))

    # 2. Peer blacksmith base shadow (frame 0 of shadow strip)
    shadow_path = ART_DIR / "peer_blacksmith_shadow_strip.webp"
    shadow_sheet = Image.open(shadow_path).convert("RGBA")
    shadow_fw = shadow_sheet.width // 6
    shadow_fh = shadow_sheet.height
    shadow_frame = shadow_sheet.crop((0, 0, shadow_fw, shadow_fh))
    trimmed_shadow, sx, sy = trim_with_pivot(
        shadow_frame, shadow_fw * 0.42, float(shadow_fh)
    )
    sprites.append(AtlasSprite("peer_shadow", trimmed_shadow, sx, sy))

    # 3. Sect anvil props
    prop_names = [
        "prop_anvil_lightning_dragon",
        "prop_anvil_fire_bagua",
        "prop_anvil_mountain_stone",
    ]
    for prop_name in prop_names:
        prop_img = Image.open(PROPS_DIR / f"{prop_name}.webp").convert("RGBA")
        trimmed_prop, px, py = trim_with_pivot(
            prop_img, prop_img.width * 0.5, float(prop_img.height)
        )
        sprites.append(AtlasSprite(prop_name, trimmed_prop, px, py))

    # 4. Procedural crisp golem_core icon
    golem_img = generate_golem_core(128)
    trimmed_golem, gx, gy = trim_with_pivot(
        golem_img, golem_img.width * 0.5, golem_img.height * 0.5
    )
    sprites.append(AtlasSprite("golem_core", trimmed_golem, gx, gy))

    return sprites


def pack_atlas(sprites: list[AtlasSprite]) -> tuple[Image.Image, Image.Image, dict]:
    # Sort tallest first for tight shelf packing
    ordered_for_pack = sorted(
        sprites, key=lambda s: (-s.image.height, -s.image.width, s.name)
    )

    placements: dict[str, tuple[int, int, AtlasSprite]] = {}
    cursor_x = PADDING
    cursor_y = PADDING
    row_height = 0

    for sprite in ordered_for_pack:
        w, h = sprite.image.size
        if cursor_x + w + PADDING > ATLAS_WIDTH:
            cursor_y += row_height + PADDING
            cursor_x = PADDING
            row_height = 0
        placements[sprite.name] = (cursor_x, cursor_y, sprite)
        cursor_x += w + PADDING
        row_height = max(row_height, h)

    used_height = cursor_y + row_height + PADDING
    atlas_height = next_power_of_two(used_height)

    color_atlas = Image.new("RGBA", (ATLAS_WIDTH, atlas_height), (0, 0, 0, 0))
    normal_atlas = Image.new("RGBA", (ATLAS_WIDTH, atlas_height), (128, 128, 255, 0))

    frames_meta: dict[str, dict[str, float | int]] = {}
    for sprite in sprites:
        x, y, _ = placements[sprite.name]
        w, h = sprite.image.size
        normal_sprite = generate_sobel_normal_map(sprite.image)

        color_atlas.paste(sprite.image, (x, y))
        normal_atlas.paste(normal_sprite, (x, y))

        frames_meta[sprite.name] = {
            "x": x,
            "y": y,
            "w": w,
            "h": h,
            "u0": round(x / ATLAS_WIDTH, 6),
            "v0": round(y / atlas_height, 6),
            "u1": round((x + w) / ATLAS_WIDTH, 6),
            "v1": round((y + h) / atlas_height, 6),
            "pivotX": sprite.pivot_x,
            "pivotY": sprite.pivot_y,
        }

    metadata = {
        "width": ATLAS_WIDTH,
        "height": atlas_height,
        "frames": frames_meta,
    }
    return color_atlas, normal_atlas, metadata


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sprites = collect_sprites()
    color_atlas, normal_atlas, metadata = pack_atlas(sprites)

    color_path = OUT_DIR / "forge_actors_atlas.webp"
    normal_path = OUT_DIR / "forge_actors_atlas_n.webp"
    json_path = OUT_DIR / "forge_actors_atlas.json"

    color_atlas.save(color_path, format="WEBP", lossless=True, method=6)
    normal_atlas.save(normal_path, format="WEBP", lossless=True, method=6)
    json_path.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")

    print(f"Packed {len(metadata['frames'])} frames into {metadata['width']}x{metadata['height']}")
    print(f"  Color atlas:  {color_path} ({color_path.stat().st_size:,} bytes)")
    print(f"  Normal atlas: {normal_path} ({normal_path.stat().st_size:,} bytes)")
    print(f"  JSON manifest:{json_path} ({json_path.stat().st_size:,} bytes)")
    print("  Frame keys:", ", ".join(metadata["frames"].keys()))


if __name__ == "__main__":
    main()
