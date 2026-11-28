"""Draws the extension icon (a heart with a plaster) as PNGs, using only the standard library."""
import math, struct, sys, zlib, os

HEART = (224, 36, 72)
HEART_DARK = (176, 20, 52)
PLASTER = (240, 196, 140)
PAD = (250, 224, 190)
HOLE = (205, 160, 110)

def heart_value(x, y):
    # Classic implicit heart: <= 0 inside. x,y roughly in [-1.3, 1.3].
    return (x * x + y * y - 1) ** 3 - x * x * y ** 3

def color_at(u, v):
    """u,v in [0,1], v down. Returns RGBA or None."""
    # Heart coordinates
    x = (u - 0.5) * 2.75
    y = -(v - 0.53) * 2.75
    inside = heart_value(x, y) <= 0
    if not inside:
        return None
    # Plaster: rotated rectangle across the heart (-30 degrees)
    a = math.radians(-32)
    cx, cy = u - 0.5, v - 0.5
    pu = cx * math.cos(a) - cy * math.sin(a)
    pv = cx * math.sin(a) + cy * math.cos(a)
    if abs(pu) < 0.40 and abs(pv) < 0.11:
        if abs(pu) < 0.11:
            # centre pad with little holes
            for hx in (-0.05, 0.05):
                for hy in (-0.045, 0.045):
                    if (pu - hx) ** 2 + (pv - hy) ** 2 < 0.017 ** 2:
                        return HOLE
            return PAD
        return PLASTER
    # Simple shading: darker towards the lower right edge
    shade = heart_value(x * 1.08, y * 1.08) > 0 and (x + -y) > 0.3
    return HEART_DARK if shade else HEART

def render(size, ss=6):
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            r = g = b = a = 0
            for sy in range(ss):
                for sx in range(ss):
                    c = color_at((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size)
                    if c:
                        r += c[0]; g += c[1]; b += c[2]; a += 1
            n = ss * ss
            if a:
                row += bytes([r // a, g // a, b // a, round(255 * a / n)])
            else:
                row += bytes([0, 0, 0, 0])
        rows.append(bytes(row))
    raw = b"".join(rows)
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9))
            + chunk(b"IEND", b""))

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for s in (16, 32, 48, 128):
    with open(os.path.join(out, f"icon-{s}.png"), "wb") as f:
        f.write(render(s))
print("done")
