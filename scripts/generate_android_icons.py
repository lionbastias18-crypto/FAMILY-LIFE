#!/usr/bin/env python3
"""Create legacy and adaptive Android launcher icons from the app's official logo."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public/logo/1_20261223_124957_0000.png"
RES = ROOT / "android/app/src/main/res"
BG = (239, 229, 220, 255)

if not SOURCE.is_file():
    raise SystemExit(f"No se encontró el logo oficial: {SOURCE}")

logo = Image.open(SOURCE).convert("RGBA")
if logo.width < 64 or logo.height < 64:
    raise SystemExit("El logo debe tener al menos 64 x 64 píxeles.")

def make_icon(size: int, safe: float, transparent: bool = False) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0) if transparent else BG)
    art = logo.copy()
    art.thumbnail((int(size * safe), int(size * safe)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(art, ((size - art.width) // 2, (size - art.height) // 2))
    return canvas

# Legacy icons support older Android launchers.
for density, size in {"mdpi":48, "hdpi":72, "xhdpi":96, "xxhdpi":144, "xxxhdpi":192}.items():
    folder = RES / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    make_icon(size, 0.84).save(folder / "ic_launcher.png")
    make_icon(size, 0.84).save(folder / "ic_launcher_round.png")

# Adaptive foregrounds stay inside Android's central safe zone.
for density, size in {"mdpi":108, "hdpi":162, "xhdpi":216, "xxhdpi":324, "xxxhdpi":432}.items():
    folder = RES / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    make_icon(size, 0.68, transparent=True).save(folder / "ic_launcher_foreground.png")

values = RES / "values"
values.mkdir(parents=True, exist_ok=True)
(values / "ic_launcher_background.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\\n'
    '<resources><color name="ic_launcher_background">#EFE5DC</color></resources>\\n',
    encoding="utf-8",
)
adaptive = RES / "mipmap-anydpi-v26"
adaptive.mkdir(parents=True, exist_ok=True)
xml = (
    '<?xml version="1.0" encoding="utf-8"?>\\n'
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\\n'
    '    <background android:drawable="@color/ic_launcher_background" />\\n'
    '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\\n'
    '</adaptive-icon>\\n'
)
(adaptive / "ic_launcher.xml").write_text(xml, encoding="utf-8")
(adaptive / "ic_launcher_round.xml").write_text(xml, encoding="utf-8")
print("Iconos Android generados desde el PNG oficial (legacy + adaptive).")
