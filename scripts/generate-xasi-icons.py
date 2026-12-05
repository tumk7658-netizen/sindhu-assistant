#!/usr/bin/env python3
"""Generate XASI Android launcher assets from the approved square PNG."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/images/xasi-approved-icon.png"
RES = ROOT / "android/app/src/main/res"
ASSETS = ROOT / "assets/images"

if not SOURCE.exists():
    raise SystemExit("Missing assets/images/xasi-approved-icon.png; add the approved XASI icon first.")

image = Image.open(SOURCE).convert("RGBA")
side = min(image.size)
left, top = (image.width - side) // 2, (image.height - side) // 2
image = image.crop((left, top, left + side, top + side))

ASSETS.mkdir(parents=True, exist_ok=True)
image.resize((1024, 1024), Image.Resampling.LANCZOS).save(ASSETS / "icon.png", optimize=True)
image.resize((1024, 1024), Image.Resampling.LANCZOS).save(ASSETS / "android-icon-foreground.png", optimize=True)
image.resize((1024, 1024), Image.Resampling.LANCZOS).save(ASSETS / "splash-icon.png", optimize=True)
# Monochrome adaptive layer: preserve transparent background and convert artwork to white alpha mask.
mono = Image.new("RGBA", image.size, (255, 255, 255, 0))
mono.putalpha(image.getchannel("A"))
mono.save(ASSETS / "android-icon-monochrome.png", optimize=True)
Image.new("RGBA", (432, 432), (8, 12, 32, 255)).save(ASSETS / "android-icon-background.png", optimize=True)

for density, size in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)):
    folder = RES / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    icon = image.resize((size, size), Image.Resampling.LANCZOS)
    icon.save(folder / "ic_launcher.webp", "WEBP", quality=90, method=6)
    icon.save(folder / "ic_launcher_round.webp", "WEBP", quality=90, method=6)
    icon.save(folder / "ic_launcher_foreground.webp", "WEBP", quality=90, method=6)
    mono_icon = Image.new("RGBA", icon.size, (255, 255, 255, 0))
    mono_icon.putalpha(icon.getchannel("A"))
    mono_icon.save(folder / "ic_launcher_monochrome.webp", "WEBP", quality=90, method=6)
    Image.new("RGBA", (size, size), (8, 12, 32, 255)).save(folder / "ic_launcher_background.webp", "WEBP", quality=90)
print("XASI launcher icons generated for all Android densities.")
