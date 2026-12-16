"""Vischeck: can a player see an enemy, or is there a wall in between?

Draws a line from the player's eye to the enemy's head and chest, and checks
it against every triangle of the map. One clear line is enough to be visible.

    python code/vischeck.py de_mirage "1187,-1189,-185" "1158,-764,-180"

The points are x,y,z of the player's eye and the enemy's head, in game units.

The detector does this check with awpy's version, which is much faster. This
one is written out in numpy so you can read it. On 900 random lines over three
maps the two agreed on 898. Doors that move, glass
that breaks and smoke are not in the map, so they don't count here.
"""
import gzip
import sys
from pathlib import Path

import numpy as np

MAPS = Path(__file__).resolve().parents[1] / "docs/play/data"
CHEST = 20.0      # units below the head


def load_map(name):
    """Every triangle of a map, as (n, 3 corners, xyz)."""
    b = gzip.decompress((MAPS / f"{name}.bin").read_bytes())
    nv, nt = (int(n) for n in np.frombuffer(b, "<u4", 2))
    corners = np.frombuffer(b, "<i2", nv * 3, 8).reshape(3, nv).T / 2                 # stored in half units
    steps = np.frombuffer(b, np.uint8, nt * 12, 8 + nv * 6).reshape(4, -1).T.copy().view("<i4")
    return corners[np.cumsum(steps).reshape(-1, 3)]                                   # each index is stored as a step from the last


def blocked(a, b, tri):
    """True if any triangle is in the way between a and b (Möller-Trumbore)."""
    lo, hi = np.minimum(a, b), np.maximum(a, b)
    near = (tri.max(1) >= lo).all(1) & (tri.min(1) <= hi).all(1)      # the rest can't touch the line
    p, q, r = tri[near].transpose(1, 0, 2)
    d, e1, e2 = b - a, q - p, r - p
    h = np.cross(d, e2)
    det = (e1 * h).sum(1)
    ok = np.abs(det) > 1e-9                                           # 0 means the line runs along the triangle
    f = 1 / np.where(ok, det, 1)
    s = a - p
    u = f * (s * h).sum(1)                                            # where on the triangle it hits
    k = np.cross(s, e1)
    v = f * (k @ d)
    t = f * (e2 * k).sum(1)                                           # where on the line it hits
    return bool((ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-6) & (t < 1 - 1e-6)).any())


def visible(eye, head, tri):
    eye, head = np.asarray(eye, float), np.asarray(head, float)
    return not all(blocked(eye, head - [0, 0, z], tri) for z in (0, CHEST))


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    eye, head = ([float(v) for v in s.split(",")] for s in sys.argv[2:])
    print("visible" if visible(eye, head, load_map(sys.argv[1])) else "behind a wall")
