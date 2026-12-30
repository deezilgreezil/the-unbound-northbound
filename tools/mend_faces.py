"""The kit's face sheet cut two drawings short: the afraid brows (flat along the top) and the shouting mouth (flat along the chin).
This lays those two pieces in again from the approved drawing itself, eased to fit the part of the sheet the head shows.
  python mend_faces.py <isaiah_faces.jpeg> <face sheet in> <face sheet out>"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
S = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float)
A = np.array(Image.open(sys.argv[2]).convert('RGB')).astype(float)
O = A.copy()
# where each tile sits in the drawing: scale x, scale y, left, top (fitted to the pixels the kit kept)
AFRAID, SHOUT = (1.0674, 1.0717, 1936.2, 281.92), (1.0676, 1.0696, 695.05, 1166.49)
ss = 4
def lay(tx, ty, h, fit, ts, src, x0, x1, ramp, top=None, foot=None, inner=None):
    """rows ts of the tile show rows src of the drawing"""
    y, x = np.mgrid[0:h * ss, 0:256 * ss].astype(float)
    y, x = (y + .5) / ss - .5, (x + .5) / ss - .5
    v = np.interp(y, ts, src)
    n = np.stack([map_coordinates(S[..., c], [fit[3] + v * fit[1], fit[2] + x * fit[0]], order=1, mode='nearest') for c in range(3)], -1)
    n = n.reshape(h, ss, 256, ss, 3).mean((1, 3))
    y, x = np.mgrid[0:h, 0:256].astype(float)
    m = np.clip((x - x0) / ramp, 0, 1) * np.clip((x1 - x) / ramp, 0, 1)
    if top: m = m * np.clip((y - top[0]) / (top[1] - top[0]), 0, 1)
    if inner:  # rows, and how far in from the sides the drawing stops being face there
        a, b, w = inner
        k = np.clip((x - w) / 5, 0, 1) * np.clip((256 - w - x) / 5, 0, 1)
        m = np.where((y >= a) & (y < b), m * k, m)
    if foot:  # hand back to the kit's own drawing below the brows, lower at their outer ends
        e = foot[0] + (foot[1] - foot[0]) * np.clip((np.abs(x - 128) - 62) / 24, 0, 1)
        m = m * np.clip((e - y) / 4, 0, 1)
    m = m[..., None]
    base = O[ty:ty + h, tx:tx + 256].copy()
    g = (y > 70) & (y < 100) & (np.abs(x - 128) < 60) & (np.abs(n - base).max(-1) < 30) if top else (y < 20) & (np.abs(x - 128) > 60) & (np.abs(x - 128) < 85) & (np.abs(n - base).max(-1) < 30)
    n = n + (np.median((base - n)[g], 0) if g.sum() > 50 else 0)  # the kit's sheet is a touch warmer than the drawing
    if top:  # plain skin behind the brows, so the short ones do not show through
        skin = np.median(base[h - 34:h - 22, 60:200].reshape(-1, 3), 0)
        k = np.clip((x - 24) / 10, 0, 1) * np.clip((232 - x) / 10, 0, 1) * np.clip((34 - y) / 6, 0, 1)
        base = base * (1 - k[..., None]) + skin * k[..., None]
    O[ty:ty + h, tx:tx + 256] = base * (1 - m) + n * m
lay(512, 0, 108, AFRAID, [0, 13, 38, 81, 107], [-20, -4, 31, 75, 107], 9, 247, 6, (8, 12), inner=(0, 27, 20))
for ty in (111, 222):  # worried, and shut in grief, wear the same brows
    lay(512, ty, 108, AFRAID, [0, 12, 33, 107], [-20, -4, 25, 99], 9, 247, 6, (7, 11), foot=(31, 42), inner=(0, 24, 20))
lay(768, 440, 163, SHOUT, [0, 46, 157, 163], [0, 46, 194, 200], 36, 220, 10, inner=(144, 163, 50))
# a sliver of the open eye was left above each shut one
for a, b in ((36, 82), (174, 220)):
    w = np.clip(np.minimum(np.arange(a, b) - a, b - 1 - np.arange(a, b)) / 5, 0, 1)[None, :, None]
    O[222 + 37:222 + 48, 512 + a:512 + b] = O[222 + 37:222 + 48, 512 + a:512 + b] * (1 - w) + O[222 + 48:222 + 49, 512 + a:512 + b] * w

lum = lambda a: a.mean(-1)
# temples: smears of hair colour and loose ends of brow, painted over with his skin
for k in range(12):
    tx, ty = 256 * (k % 4), 111 * (k // 4)
    T = O[ty:ty + 108, tx:tx + 256]
    y, x = np.mgrid[0:108, 0:256].astype(float)
    for flip in (0, 1):
        t = T[:, ::-1] if flip else T
        skin = np.median(t[60:90, 18:34].reshape(-1, 3), 0)
        w = np.clip((14 - x) / 3, 0, 1)
        w = np.maximum(w, np.clip((23 - x) / 4, 0, 1) * np.clip((26 - y) / 2, 0, 1))
        w = w * np.clip((104 - y) / 10, 0, 1)
        t[:] = t * (1 - w[..., None]) + skin * w[..., None]
# cheeks: one clean edge from sideburn to moustache, as drawn, in place of a ragged one
for k in range(12):
    tx, ty = 256 * (k % 4), 440 + 174 * (k // 4)
    if ty + 150 > O.shape[0]: continue
    T = O[ty:ty + 150, tx:tx + 256]
    for flip in (0, 1):
        t = T[:, ::-1] if flip else T
        d = lum(t) < 62
        tops = [np.argmax(d[44:, c]) + 44 for c in range(43, 57)]
        tipy = max(tops); tipx = 43 + int(np.argmax(tops))
        tipy = min(tipy, 118)
        Y, X = (np.mgrid[0:150 * ss, 0:256 * ss] + .5) / ss - .5
        px, py = [-4, 0, 14, 28, tipx], [41, 43, 43 + (tipy - 43) * .30, 43 + (tipy - 43) * .62, tipy]
        from scipy.interpolate import PchipInterpolator
        e = PchipInterpolator(px, py)(np.clip(X, -4, tipx))
        slope = (tipy - 43) / tipx
        dist = (Y - e) / np.hypot(1, slope)
        skin = np.median(t[24:38, 16:40].reshape(-1, 3), 0); beard = np.median(t[118:128, 10:30].reshape(-1, 3), 0)
        n = np.where((dist < 0)[..., None], skin, beard)
        n = np.where((np.abs(dist) < 1.25)[..., None], np.array([8, 6, 5.]), n)
        n = n.reshape(150, ss, 256, ss, 3).mean((1, 3))
        y, x = np.mgrid[0:150, 0:256].astype(float)
        w = np.clip((tipx + .5 - x) / 1.5, 0, 1) * np.clip((y - 14) / 8, 0, 1) * np.clip((126 - y) / 8, 0, 1)
        t[:] = t * (1 - w[..., None]) + n * w[..., None]
Image.fromarray(np.clip(O, 0, 255).astype('uint8')).save(sys.argv[3], quality=95, method=6)
