"""Eye positions for blinking -> assets/mon/eyes.json {sprite: [[cx,cy,rx,ry], [..]]} (0..1).
Rough centres are marked by hand; refine() snaps each to the coloured iris around it."""
import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets" / "mon"
# name: (left x, right x, y)  — hand-marked on a 10x10 grid
ROUGH = {
 "embee_baby": (.28,.57,.43), "embee_evil2": (.30,.55,.42), "embee_evil3": (.31,.53,.43), "embee_good2": (.33,.55,.42), "embee_good3": (.35,.57,.40),
 "gemmy_baby": (.27,.57,.43), "gemmy_evil2": (.32,.62,.41), "gemmy_evil3": (.31,.61,.42), "gemmy_good2": (.30,.60,.41), "gemmy_good3": (.31,.60,.41),
 "leafin_baby": (.30,.55,.53), "leafin_evil2": (.32,.55,.47), "leafin_evil3": (.30,.55,.47), "leafin_good2": (.32,.55,.47), "leafin_good3": (.33,.55,.47),
 "mochiri_baby": (.35,.60,.48), "mochiri_evil2": (.37,.60,.42), "mochiri_evil3": (.40,.61,.42), "mochiri_good2": (.35,.60,.40), "mochiri_good3": (.38,.60,.45),
 "nocto_evil2": (.38,.59,.37), "nocto_evil3": (.38,.62,.38), "nocto_good2": (.37,.60,.43), "nocto_good3": (.38,.62,.47),
 "puffu_baby": (.33,.60,.47), "puffu_evil2": (.37,.60,.43), "puffu_evil3": (.38,.61,.45), "puffu_good2": (.37,.60,.42), "puffu_good3": (.38,.62,.43),
}


LID = {"leafin_evil3": [0.36, 0.30, 0.33], "gemmy_baby": [0.98, 0.94, 0.98], "nocto_evil3": [0.30, 0.27, 0.29], "embee_baby": [1.0, 0.91, 0.82], "embee_evil3": [0.32, 0.25, 0.26]}


def refine(im, cx, cy):
    rgb = im[..., :3].astype(float); a = im[..., 3]; h, w = a.shape
    lum = rgb @ [0.299, 0.587, 0.114]; sat = rgb.max(2) - rgb.min(2)
    X, Y, R = int(cx * w), int(cy * h), int(0.11 * w)
    y0, x0 = max(0, Y - R), max(0, X - R)
    win = ((sat > 50) | (lum > 232) | (lum < 45)) & (a[y0:Y + R, x0:X + R] > 200) if False else None
    m = ((sat[y0:Y + R, x0:X + R] > 55) | (lum[y0:Y + R, x0:X + R] > 235)) & (a[y0:Y + R, x0:X + R] > 200)
    sy, sx = Y - y0, X - x0
    # flood from the nearest iris pixel
    pts = np.argwhere(m)
    if not len(pts): return None
    d = ((pts - [sy, sx]) ** 2).sum(1); s = tuple(pts[d.argmin()])
    if d.min() > (0.05 * w) ** 2: return None
    seen = np.zeros_like(m); seen[s] = True; q = deque([s]); got = []
    while q:
        y, x = q.popleft(); got.append((y, x))
        for ny, nx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
            if 0 <= ny < m.shape[0] and 0 <= nx < m.shape[1] and m[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    g = np.array(got)
    ry = (g[:, 0].max() - g[:, 0].min()) / 2 + 2; rx = (g[:, 1].max() - g[:, 1].min()) / 2 + 2
    if not (0.03 * w < rx < 0.1 * w and 0.035 * h < ry < 0.12 * h): return None
    return [round(((g[:, 1].max() + g[:, 1].min()) / 2 + x0) / w, 4), round(((g[:, 0].max() + g[:, 0].min()) / 2 + y0) / h, 4), round(rx / w, 4), round(ry / h, 4)]


def lid_color(im, e):
    """Median fur colour in a ring around the eye (skips outlines, catch-lights and shiny trims)."""
    h, w = im.shape[:2]; cx, cy, rx, ry = e
    yy, xx = np.mgrid[0:h, 0:w]
    q = ((xx / w - cx) / rx) ** 2 + ((yy / h - cy) / ry) ** 2
    ring = (q > 1.35) & (q < 3.6) & (im[..., 3] > 220) & (yy / h > cy - ry * 1.9) & (yy / h < cy - ry * 0.35)
    rgb = im[..., :3][ring].astype(float)
    if not len(rgb): return [0.95, 0.9, 0.9]
    lum = rgb @ [0.299, 0.587, 0.114]; sat = rgb.max(1) - rgb.min(1)
    keep = lum > 40
    if keep.sum() > 20:
        rgb, sat = rgb[keep], sat[keep]
    keep = sat <= np.percentile(sat, 60)
    if keep.sum() > 20: rgb = rgb[keep]
    lum = rgb @ [0.299, 0.587, 0.114]
    up = lum >= np.percentile(lum, 55)
    if up.sum() > 10: rgb = rgb[up]
    m = np.median(rgb, 0) / 255
    return [round(float(v), 3) for v in m]


if __name__ == "__main__":
    res = {}
    for name, (lx, rx, y) in ROUGH.items():
        im = np.asarray(Image.open(OUT / f"{name}.webp").convert("RGBA"))
        eyes = []
        for cx in (lx, rx):
            big = name.endswith("baby")
            e = [cx, y, 0.074 if big else 0.064, 0.084 if big else 0.074]
            eyes.append(e + LID.get(name, lid_color(im, e)))
        res[name] = eyes
    (OUT / "eyes.json").write_text(json.dumps(res, separators=(",", ":")))
    # overlay check
    S = 260; names = list(res); sheet = Image.new("RGB", (S * 6, S * 5), (200, 230, 200)); dr = ImageDraw.Draw(sheet)
    for i, n in enumerate(names):
        im = Image.open(OUT / f"{n}.webp").convert("RGBA").resize((S, S)); x, y = (i % 6) * S, (i // 6) * S
        sheet.paste(im, (x, y), im)
        for cx, cy, ex, ey, *_ in res[n]:
            dr.ellipse([x + (cx - ex) * S, y + (cy - ey) * S, x + (cx + ex) * S, y + (cy + ey) * S], outline=(0, 255, 0), width=2)
        dr.text((x + 3, y + 3), n, fill=(0, 0, 0))
    import sys; sheet.save(sys.argv[1] if len(sys.argv) > 1 else "eyes_check.png")
    print(len(res), "sprites")
