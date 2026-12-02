#!/usr/bin/env python3
"""
Generates custom INVOKATION TCG Android launcher icons (legacy, round, and
adaptive foreground across mdpi..xxxhdpi) plus dark #0b1118 splash screens
from `assets/Mage_s Wisdom Deck/Card Reverse.png`.
"""

from pathlib import Path
from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parents[3]
SOURCE_IMAGE = REPO_ROOT / "assets" / "Mage_s Wisdom Deck" / "Card Reverse.png"
RES_DIR = REPO_ROOT / "apps" / "client" / "android" / "app" / "src" / "main" / "res"

BG_COLOR = (11, 17, 24, 255)      # #0B1118
GOLD_RING = (212, 175, 55, 255)   # #D4AF37

MIPMAP_SPECS = {
    "mipmap-mdpi": (48, 108),
    "mipmap-hdpi": (72, 162),
    "mipmap-xhdpi": (96, 216),
    "mipmap-xxhdpi": (144, 324),
    "mipmap-xxxhdpi": (192, 432),
}


def extract_square_emblem(src: Image.Image) -> Image.Image:
    """Extracts a centered square region framing the full 'I' tree crown-to-roots."""
    w, h = src.size
    side = int(min(w, h) * 0.84)
    left = (w - side) // 2
    top = int(h * 0.265)
    return src.crop((left, top, left + side, top + side)).convert("RGBA")


def make_legacy_square(emblem: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    pad = max(2, int(size * 0.06))
    inner = size - pad * 2
    art = emblem.resize((inner, inner), Image.Resampling.LANCZOS)

    mask = Image.new("L", (inner, inner), 0)
    draw_mask = ImageDraw.Draw(mask)
    radius = max(6, int(inner * 0.22))
    draw_mask.rounded_rectangle((0, 0, inner - 1, inner - 1), radius=radius, fill=255)

    bg_box = Image.new("RGBA", (inner, inner), BG_COLOR)
    bg_box.paste(art, (0, 0), art)
    canvas.paste(bg_box, (pad, pad), mask)

    border = ImageDraw.Draw(canvas)
    stroke = max(1, size // 32)
    border.rounded_rectangle(
        (pad, pad, pad + inner - 1, pad + inner - 1),
        radius=radius,
        outline=GOLD_RING,
        width=stroke,
    )
    return canvas


def make_round_icon(emblem: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    pad = max(1, int(size * 0.04))
    inner = size - pad * 2
    art = emblem.resize((inner, inner), Image.Resampling.LANCZOS)

    mask = Image.new("L", (inner, inner), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, inner - 1, inner - 1), fill=255)

    bg_circle = Image.new("RGBA", (inner, inner), BG_COLOR)
    bg_circle.paste(art, (0, 0), art)
    canvas.paste(bg_circle, (pad, pad), mask)

    stroke = max(1, size // 32)
    ImageDraw.Draw(canvas).ellipse(
        (pad, pad, pad + inner - 1, pad + inner - 1),
        outline=GOLD_RING,
        width=stroke,
    )
    return canvas


def make_adaptive_foreground(emblem: Image.Image, fg_size: int) -> Image.Image:
    """Places the circular emblem inside the central 62% adaptive safe zone."""
    canvas = Image.new("RGBA", (fg_size, fg_size), (0, 0, 0, 0))
    safe = int(fg_size * 0.62)
    offset = (fg_size - safe) // 2
    medallion = make_round_icon(emblem, safe)
    canvas.paste(medallion, (offset, offset), medallion)
    return canvas


def update_splash_screens(card_back: Image.Image) -> int:
    count = 0
    for splash_path in RES_DIR.glob("drawable*/splash.png"):
        with Image.open(splash_path) as existing:
            w, h = existing.size
        splash = Image.new("RGBA", (w, h), BG_COLOR)
        target_h = int(min(w, h) * 0.56)
        target_w = max(1, int(target_h * (card_back.width / card_back.height)))
        resized = card_back.resize((target_w, target_h), Image.Resampling.LANCZOS)
        x = (w - target_w) // 2
        y = (h - target_h) // 2
        splash.paste(resized, (x, y), resized)
        splash.convert("RGB").save(splash_path, format="PNG", optimize=True)
        count += 1
    return count


def main() -> None:
    if not SOURCE_IMAGE.exists():
        raise FileNotFoundError(f"Missing source image: {SOURCE_IMAGE}")

    card_back = Image.open(SOURCE_IMAGE).convert("RGBA")
    emblem = extract_square_emblem(card_back)

    for folder_name, (legacy_px, fg_px) in MIPMAP_SPECS.items():
        out_dir = RES_DIR / folder_name
        out_dir.mkdir(parents=True, exist_ok=True)
        make_legacy_square(emblem, legacy_px).save(out_dir / "ic_launcher.png", optimize=True)
        make_round_icon(emblem, legacy_px).save(out_dir / "ic_launcher_round.png", optimize=True)
        make_adaptive_foreground(emblem, fg_px).save(
            out_dir / "ic_launcher_foreground.png", optimize=True
        )

    splashes = update_splash_screens(card_back)
    print(f"Generated INVOKATION icons across {len(MIPMAP_SPECS)} densities and {splashes} splash screens.")


if __name__ == "__main__":
    main()
