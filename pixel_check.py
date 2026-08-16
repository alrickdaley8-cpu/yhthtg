#!/usr/bin/env python3
"""Numerical sanity checks on the rasterized render (render_out.png)."""
import json, struct, zlib

data = open('render_out.png', 'rb').read()
pos, W, H = 8, 0, 0
idat = b''
while pos < len(data):
    ln = struct.unpack('>I', data[pos:pos+4])[0]
    tag = data[pos+4:pos+8]
    if tag == b'IHDR':
        W, H, bitd, ctype = struct.unpack('>IIBB', data[pos+8:pos+18])
    elif tag == b'IDAT':
        idat += data[pos+8:pos+8+ln]
    pos += 12 + ln
raw = zlib.decompress(idat)
stride = W * 3
rows = []
i = 0
for y in range(H):
    f = raw[i]; i += 1
    prev = bytearray(stride)
    for x in range(W):
        r, g, b = raw[i], raw[i+1], raw[i+2]; i += 3
        if f == 0: pr, pg, pb = r, g, b
        elif f == 1: pr, pg, pb = (r + prev[x*3]) & 255, (g + prev[x*3+1]) & 255, (b + prev[x*3+2]) & 255
        else: pr, pg, pb = r, g, b
        prev[x*3], prev[x*3+1], prev[x*3+2] = pr, pg, pb
    rows.append(bytes(prev))

def px(x, y):
    if x < 0 or y < 0 or x >= W or y >= H: return (0, 0, 0)
    b = rows[y]
    return (b[x*3], b[x*3+1], b[x*3+2])

def near(c, target, tol=40):
    return all(abs(a - b) <= tol for a, b in zip(c, target))

def count_in_region(x0, y0, x1, y1, pred):
    n = 0
    for y in range(y0, y1):
        for x in range(x0, x1):
            if pred(px(x, y)): n += 1
    return n

P = 72 * 1.2; camX, camY = -118.4, -218.4
def plot_center(r, c):
    return (c * 72 + 36) * 1.2 + camX, (r * 72 + 36) * 1.2 + camY

passes, fails = [], []
def check(name, cond, detail=''):
    (passes if cond else fails).append(name + (' ' + detail if detail else ''))

# 1. ripe tree (r3,c6): canopy region should contain golden fruit pixels & mid-green canopy
cx, cy = plot_center(3, 6)
gold = count_in_region(int(cx-20), int(cy-70), int(cx+20), int(cy-5),
                       lambda c: c[0] > 180 and c[1] > 130 and c[2] < 110)
green = count_in_region(int(cx-20), int(cy-70), int(cx+20), int(cy-5),
                        lambda c: c[1] > 90 and c[0] < 120 and c[1] > c[0] and c[1] > c[2])
check('ripe tree has golden fruit pixels', gold > 8, f'gold={gold}')
check('ripe tree has green canopy', green > 200, f'green={green}')

# 2. sprout (r3,c2): light-green sprout pixels above tile
cx, cy = plot_center(3, 2)
spr = count_in_region(int(cx-10), int(cy-40), int(cx+10), int(cy-2),
                      lambda c: c[1] > 120 and c[1] > c[0] + 20 and c[1] > c[2] + 20)
check('sprout visible', spr > 6, f'sprout={spr}')

# 3. locked plot (r4,c4): dark tile
cx, cy = plot_center(4, 4)
dark = count_in_region(int(cx-20), int(cy-10), int(cx+20), int(cy+10),
                       lambda c: c[0] < 90 and c[1] < 110 and c[2] < 100)
check('locked plot is dark', dark > 400, f'dark={dark}')

# 4. empty unlocked plot (r4,c5): bright green tile
cx, cy = plot_center(4, 5)
tile = count_in_region(int(cx-20), int(cy-10), int(cx+20), int(cy+10),
                       lambda c: c[1] > 140 and c[1] > c[0] + 30)
check('empty plot shows green tile', tile > 400, f'tile={tile}')

# 5. growing tree (r3,c8): progress bar gold pixels just above the canopy top
cx, cy = plot_center(3, 8)
bar = count_in_region(int(cx-16), int(cy+2), int(cx+16), int(cy+42),
                      lambda c: c[0] > 200 and c[1] > 160 and c[2] < 130)
check('progress bar visible (gold)', bar > 20, f'bar={bar}')

# 6. trunk browns on the almost-full tree (r3,c5)
cx, cy = plot_center(3, 5)
trunk = count_in_region(int(cx-6), int(cy-55), int(cx+6), int(cy-5),
                        lambda c: c[0] > 90 and c[0] > c[2] + 25 and c[1] > c[2] + 25)
check('trunk visible (brown)', trunk > 40, f'trunk={trunk}')

# 7. hover ring around ripe tree: white-ish pixels near tile border
cx, cy = plot_center(3, 6)
ring = count_in_region(int(cx-30), int(cy-30), int(cx+30), int(cy+30),
                       lambda c: c[0] > 150 and c[1] > 190 and c[2] > 150)
check('hover highlight present', ring > 30, f'ring={ring}')

print(f'{len(passes)} passed, {len(fails)} failed')
for f in fails: print('  FAIL:', f)
exit(1 if fails else 0)
