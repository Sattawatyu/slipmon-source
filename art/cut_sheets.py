"""Cut the AI character sheets (5 forms in a row on white) into transparent sprites.

    python art/cut_sheets.py            # all sheets in art/raw -> assets/mon/<species>_<form>.png

Background removal floods only from the image border, so white fur inside the dark outline stays white.
"""
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "art" / "raw", ROOT / "assets" / "mon"
FORMS = ["baby", "good2", "evil2", "good3", "evil3"]
SIZE = 384


def background_mask(rgb: np.ndarray, tol: int = 28) -> np.ndarray:
    """True where a pixel is near-white AND connected to the border."""
    h, w, _ = rgb.shape
    near = (rgb.min(axis=2) >= 255 - tol) & ((rgb.max(axis=2) - rgb.min(axis=2)) <= 24)
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if near[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if near[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and near[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    return seen


def column_groups(alpha: np.ndarray, want: int = 5) -> list[tuple[int, int]]:
    """Split the row into `want` figures at the narrowest columns (figures may touch at tails/ears)."""
    prof = (alpha > 40).sum(axis=0).astype(float)
    # Preferred: cut in the middle of the (want-1) widest fully empty column runs between figures.
    on0 = np.nonzero(prof > 0)[0]
    if len(on0):
        lo, hi = int(on0[0]), int(on0[-1]) + 1
        runs, x = [], lo
        while x < hi:
            if prof[x] == 0:
                y = x
                while y < hi and prof[y] == 0:
                    y += 1
                runs.append((y - x, x, y)); x = y
            else:
                x += 1
        runs.sort(reverse=True)
        if len(runs) >= want - 1 and runs[want - 2][0] >= 6:
            mids = sorted((r[1] + r[2]) // 2 for r in runs[: want - 1])
            edges = [lo] + mids + [hi]
            return [(edges[i], edges[i + 1]) for i in range(len(edges) - 1)]
    k = 9; prof = np.convolve(prof, np.ones(k) / k, mode="same")
    on = np.nonzero(prof > 1)[0]
    left, right = int(on[0]), int(on[-1]) + 1
    span = right - left
    cuts: list[int] = []
    order = np.argsort(prof[left:right]) + left
    for x in order:
        if len(cuts) == want - 1:
            break
        if x - left < span * 0.06 or right - x < span * 0.06:
            continue
        if all(abs(x - c) > span * 0.09 for c in cuts):
            cuts.append(int(x))
    edges = [left] + sorted(cuts) + [right]
    return [(edges[i], edges[i + 1]) for i in range(len(edges) - 1)]


def drop_edge_slivers(piece: Image.Image) -> Image.Image:
    """Remove small blobs touching the left/right cut edge (bits of the neighbouring figure)."""
    a = np.asarray(piece.getchannel("A")) > 40
    h, w = a.shape
    lab = np.zeros((h, w), np.int32); n = 0; sizes = {}; edge = set()
    for sy in range(h):
        for sx in np.nonzero(a[sy] & (lab[sy] == 0))[0]:
            if lab[sy, sx]:
                continue
            n += 1; q = deque([(sy, sx)]); lab[sy, sx] = n; cnt = 0
            while q:
                y, x = q.popleft(); cnt += 1
                if x <= 1 or x >= w - 2:
                    edge.add(n)
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and a[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = n; q.append((ny, nx))
            sizes[n] = cnt
    if not sizes:
        return piece
    big = max(sizes.values())
    kill = [i for i in edge if sizes[i] < big * 0.15]
    if not kill:
        return piece
    arr = np.asarray(piece).copy()
    arr[np.isin(lab, kill), 3] = 0
    return Image.fromarray(arr)


def label(mask: np.ndarray):
    """4-connected component labelling. Returns (labels, count, boxes as (yslice, xslice))."""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32); n = 0; boxes = []
    ys, xs = np.nonzero(mask)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if lab[sy, sx]:
            continue
        n += 1; lab[sy, sx] = n; q = deque([(sy, sx)]); y0 = y1 = sy; x0 = x1 = sx
        while q:
            y, x = q.popleft()
            if y < y0: y0 = y
            if y > y1: y1 = y
            if x < x0: x0 = x
            if x > x1: x1 = x
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = n; q.append((ny, nx))
        boxes.append((slice(y0, y1 + 1), slice(x0, x1 + 1)))
    return lab, n, boxes


def figure_pieces(rgba: Image.Image, alpha: np.ndarray, want: int = 5):
    """Separate figures by connected outline (ears may reach past the neighbour's left edge at another height).
    The `want` biggest blobs are the figures; small blobs (sparkles, loose bits) join the nearest figure."""
    lab, n, boxes = label(alpha > 40)
    if n < want:
        return None
    sizes = np.bincount(lab.ravel(), minlength=n + 1)[1:]
    order = np.argsort(sizes)[::-1]
    big = [int(i) + 1 for i in order[:want]]
    if sizes[order[want - 1]] < sizes[order[0]] * 0.04:      # a figure is merged with its neighbour
        return None
    cen = {i: ((boxes[i - 1][1].start + boxes[i - 1][1].stop) / 2, (boxes[i - 1][0].start + boxes[i - 1][0].stop) / 2) for i in range(1, n + 1)}
    owner = {i: i for i in big}
    for i in range(1, n + 1):
        if i in owner:
            continue
        sl = boxes[i - 1]
        def dist(f):
            fb = boxes[f - 1]
            dx = max(fb[1].start - sl[1].stop, sl[1].start - fb[1].stop, 0)
            dy = max(fb[0].start - sl[0].stop, sl[0].start - fb[0].stop, 0)
            return dx * dx + dy * dy
        owner[i] = min(big, key=dist)
    big.sort(key=lambda f: cen[f][0])
    arr = np.asarray(rgba)
    out = []
    for f in big:
        keep = np.isin(lab, [i for i, o in owner.items() if o == f])
        keep = np.asarray(Image.fromarray(keep.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(5))) > 0  # soft edge
        a2 = arr.copy(); a2[~keep, 3] = 0
        out.append(Image.fromarray(a2))
    return out


def cut(path: Path) -> list[Path]:
    species = path.stem.split("_")[-1]
    img = Image.open(path).convert("RGB")
    rgb = np.asarray(img).astype(np.int16)
    bg = background_mask(rgb)
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    a_img = Image.fromarray(alpha).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    rgba = img.convert("RGBA"); rgba.putalpha(a_img)
    pieces = figure_pieces(rgba, np.asarray(a_img))
    if pieces is None:
        groups = column_groups(np.asarray(a_img))
        if len(groups) != 5:
            print(f"  ! {path.name}: found {len(groups)} figures, expected 5 - check this sheet"); return []
        pieces = [drop_edge_slivers(rgba.crop((x0, 0, x1, rgba.height))) for x0, x1 in groups]
    OUT.mkdir(parents=True, exist_ok=True)
    out = []
    for form, piece in zip(FORMS, pieces):
        bbox = piece.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
        piece = piece.crop(bbox)
        # square canvas, feet on the bottom edge, small margin
        side = int(max(piece.width, piece.height) * 1.08)
        canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        canvas.paste(piece, ((side - piece.width) // 2, side - piece.height - int(side * 0.02)), piece)
        canvas = canvas.resize((SIZE, SIZE), Image.LANCZOS)
        dst = OUT / f"{species}_{form}.webp"
        canvas.resize((320, 320), Image.LANCZOS).save(dst, "WEBP", quality=88, method=6)
        out.append(dst)
    print(f"  {path.name}: 5 sprites")
    return out


if __name__ == "__main__":
    sheets = [Path(p) for p in sys.argv[1:]] or sorted(RAW.glob("slipmon_sheet*.png"))
    for s in sheets:
        cut(s)
