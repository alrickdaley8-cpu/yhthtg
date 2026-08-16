#!/usr/bin/env python3
"""Tiny pure-python rasterizer for the ops recorded by render_check.js.
Outputs render_out.png. Approximate but good enough for visual QA."""
import json, math, struct, zlib

W, H = 800, 600
img = bytearray([230, 240, 225]) * W * H          # light background

def blend(x, y, r, g, b, a):
    if x < 0 or y < 0 or x >= W or y >= H: return
    i = (y * W + x) * 3
    oa = a / 255.0
    img[i]   = int(img[i]   * (1 - oa) + r * oa)
    img[i+1] = int(img[i+1] * (1 - oa) + g * oa)
    img[i+2] = int(img[i+2] * (1 - oa) + b * oa)

def parse_color(c, alpha=1.0):
    c = (c or '#000').strip()
    if c.startswith('#'):
        c = c.lstrip('#')
        if len(c) == 3: c = ''.join(ch * 2 for ch in c)
        r, g, b = int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16)
        return r, g, b, int(alpha * 255)
    if c.startswith('rgba'):
        p = c[5:-1].split(',')
        return int(float(p[0])), int(float(p[1])), int(float(p[2])), int(float(p[3]) * alpha * 255)
    if c.startswith('rgb'):
        p = c[4:-1].split(',')
        return int(float(p[0])), int(float(p[1])), int(float(p[2])), int(alpha * 255)
    return 128, 128, 128, int(alpha * 255)

def fill_rect(x, y, w, h, col):
    x0, y0 = int(x), int(y); x1, y1 = int(x + w), int(y + h)
    for yy in range(max(0, y0), min(H, y1)):
        for xx in range(max(0, x0), min(W, x1)):
            blend(xx, yy, *col)

def fill_ellipse(cx, cy, rx, ry, col):
    x0, x1 = int(cx - rx), int(cx + rx); y0, y1 = int(cy - ry), int(cy + ry)
    for yy in range(max(0, y0), min(H, y1 + 1)):
        t = (yy - cy) / ry if ry else 0
        if abs(t) > 1: continue
        half = rx * math.sqrt(1 - t * t)
        for xx in range(max(0, int(cx - half)), min(W, int(cx + half) + 1)):
            blend(xx, yy, *col)

def flatten(segs):
    """Return list of subpaths (each a list of points), with arcs/quads sampled."""
    sub = []; cur = []
    for s in segs:
        if s['op'] == 'M':
            if cur: sub.append(cur)
            cur = [s['p']]
        elif s['op'] == 'L':
            cur.append(s['p'])
        elif s['op'] == 'Q':
            p0 = cur[-1]; c = s['c']; p1 = s['p']
            for i in range(1, 13):
                t = i / 12
                cur.append([(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
                            (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]])
        elif s['op'] == 'A':
            cx, cy, r, sa, ea = s['c'][0], s['c'][1], s['r'], s['sa'], s['ea']
            n = 24
            for i in range(n + 1):
                a = sa + (ea - sa) * i / n
                cur.append([cx + r * math.cos(a), cy + r * math.sin(a)])
    if cur: sub.append(cur)
    return sub

def fill_path(segs, col):
    subs = flatten(segs)
    for sub in subs:
        if len(sub) < 3: continue
        ys = [p[1] for p in sub]
        y0, y1 = int(min(ys)), int(max(ys)) + 1
        for yy in range(max(0, y0), min(H, y1)):
            xs = []
            for i in range(len(sub)):
                p1 = sub[i]; p2 = sub[(i + 1) % len(sub)]
                if p1[1] == p2[1]: continue
                if (p1[1] <= yy < p2[1]) or (p2[1] <= yy < p1[1]):
                    xs.append(p1[0] + (yy - p1[1]) * (p2[0] - p1[0]) / (p2[1] - p1[1]))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for xx in range(max(0, int(xs[i])), min(W, int(xs[i + 1]) + 1)):
                    blend(xx, yy, *col)

def stroke_path(segs, col, lw):
    subs = flatten(segs)
    rad = lw / 2
    for sub in subs:
        for i in range(len(sub) - 1):
            x0, y0 = sub[i]; x1, y1 = sub[i + 1]
            steps = max(1, int(math.hypot(x1 - x0, y1 - y0) / 2))
            for s in range(steps + 1):
                t = s / steps
                fill_ellipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rad, rad, col)

ops = json.load(open('render_out.json'))
for o in ops:
    col = parse_color(o.get('fill'), o.get('a', 1))
    if o['t'] == 'rect': fill_rect(o['x'], o['y'], o['w'], o['h'], col)
    elif o['t'] == 'ellipse': fill_ellipse(o['c'][0], o['c'][1], o['rx'], o['ry'], col)
    elif o['t'] == 'path':
        if o.get('fill') and o['fill'] != 'none': fill_path(o['path'], col)
        if o.get('stroke'): stroke_path(o['path'], parse_color(o['stroke'], o.get('a', 1)), o.get('lw', 1))
    elif o['t'] == 'text':
        # placeholder box so we know text exists
        fill_rect(o['x'] - 22, o['y'] - 8, 44, 14, (60, 90, 60, 180))

# write PNG (RGB, filter byte per scanline)
raw = b''.join(b'\x00' + bytes(img[y * W * 3:(y + 1) * W * 3]) for y in range(H))
def chunk(tag, data):
    c = struct.pack('>I', len(data)) + tag + data
    return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
png = b'\x89PNG\r\n\x1a\n'
png += chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 2, 0, 0, 0))
png += chunk(b'IDAT', zlib.compress(raw, 6))
png += chunk(b'IEND', b'')
open('render_out.png', 'wb').write(png)
print('wrote render_out.png')
