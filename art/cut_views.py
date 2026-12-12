"""Cut the back-view and side-view sheets into sprites that match the front sprites' size and foot line.

    python art/cut_views.py     # art/raw/slipmon_back*.png, slipmon_side*.png -> assets/mon/<species>_<form>_<view>.webp
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cut_sheets import FORMS, OUT, RAW, background_mask, column_groups, drop_edge_slivers, figure_pieces  # noqa: E402

W = 320


def pieces_of(path: Path):
    img = Image.open(path).convert("RGB")
    bg = background_mask(np.asarray(img).astype(np.int16))
    a_img = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    rgba = img.convert("RGBA"); rgba.putalpha(a_img)
    pieces = figure_pieces(rgba, np.asarray(a_img))
    if pieces is None:
        groups = column_groups(np.asarray(a_img))
        if len(groups) != 5:
            return None
        pieces = [drop_edge_slivers(rgba.crop((x0, 0, x1, rgba.height))) for x0, x1 in groups]
    return pieces


def cut(path: Path):
    view, species = path.stem.split("_")[1].rstrip("0123456789"), path.stem.split("_")[-1]
    pieces = pieces_of(path)
    if not pieces:
        print("  !", path.name, "could not find 5 figures"); return
    for form, piece in zip(FORMS, pieces):
        front = Image.open(OUT / f"{species}_{form}.webp").convert("RGBA")
        fb = front.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
        piece = piece.crop(piece.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox())
        k = (fb[3] - fb[1]) / piece.height                       # same height as the front sprite
        k = min(k, W * 0.98 / piece.width)                        # but never wider than the canvas
        piece = piece.resize((max(1, round(piece.width * k)), max(1, round(piece.height * k))), Image.LANCZOS)
        cx = (fb[0] + fb[2]) / 2
        x = int(min(max(0, cx - piece.width / 2), W - piece.width))
        canvas = Image.new("RGBA", (W, W), (0, 0, 0, 0))
        canvas.paste(piece, (x, fb[3] - piece.height), piece)
        canvas.save(OUT / f"{species}_{form}_{view}.webp", "WEBP", quality=88, method=6)
    print(f"  {path.name}: 5 {view} sprites")


if __name__ == "__main__":
    pats = sys.argv[1:] or ["slipmon_back*.png", "slipmon_side*.png", "slipmon_step*.png"]
    for pat in pats:
        for s in sorted(RAW.glob(pat)):
            cut(s)
