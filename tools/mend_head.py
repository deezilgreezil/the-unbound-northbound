"""Cleans two stray smears off the head on the kit's body sheet: brown patches at the temples, a grey smudge in the hair behind each ear.
  python mend_head.py <body sheet in> <body sheet out>"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as g
I = Image.open(sys.argv[1]); A = np.array(I.convert('RGB')).astype(float)
def soft(x0, y0, x1, y1, r):
    y, x = np.mgrid[0:A.shape[0], 0:A.shape[1]]
    return np.clip(np.minimum.reduce([x - x0, x1 - x, y - y0, y1 - y]) / r, 0, 1)
L = A.mean(-1)
for x0, x1 in ((270, 332), (555, 617)):
    y0, y1 = 930, 1100
    P = (slice(y0 - 60, y1 + 60), slice(x0 - 60, x1 + 60))
    a, l = A[P], L[P]
    ok = ((l > 100) & (a[..., 0] > a[..., 2] * 1.7)).astype(float)
    ok = (g(ok, 1.5) > .8).astype(float)
    base = np.stack([g(a[..., c] * ok, 26) for c in range(3)], -1) / np.maximum(g(ok, 26), 1e-3)[..., None]
    m = g(((l > 78) & (a[..., 0] > a[..., 2] * 1.5)).astype(float), .8) * soft(x0, y0, x1, y1, 8)[P]
    A[P] = a * (1 - m[..., None]) + base * m[..., None]
for x0, x1 in ((150, 194), (694, 740)):
    m = soft(x0, 1112, x1, 1190, 6)[..., None]
    A = A * (1 - m) + np.array([32, 28, 24.]) * m
Image.fromarray(np.clip(A, 0, 255).astype('uint8')).save(sys.argv[2], quality=93, method=6)
