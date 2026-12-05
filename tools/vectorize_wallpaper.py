# SPDX-License-Identifier: GPL-3.0-only
# Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
# Copyright (C) 2026 RMvdesi (Wallpaper Beta: a picture behind the whole window)
# Modified 2026-12-05: new tool. The Backdrop takes no pictures, so this redraws a local
# image as a pure-vector SVG: an adaptive quadtree of flat-shaded triangles that reads like
# the picture under a blur (hooks/wallpaper.js adds the blur, dim and scrim). Pillow only.
# Personal use: it runs locally on the user's own image; nothing it makes ships with the mod.
#
# Run: python -I tools/vectorize_wallpaper.py <image> <out.svg> [--json <out.json>]
#        [--max-chars 110000] [--width 1600]
#      python -I tools/vectorize_wallpaper.py --self-test
import argparse
import heapq
import json
import os
import re
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFilter, ImageOps

MAX_CHARS = 110_000
# The aspect the picture is center-cropped into, so the viewBox stays 16:9-ish.
MIN_ASPECT, MAX_ASPECT = 1.5, 2.1
WORK_WIDTH = 320  # pixels the picture is sampled at
MIN_CELL = 2  # smallest quadtree cell, in working pixels
FORBIDDEN = re.compile(r'href|<image|<script|CDATA|<!--|data:|base64|url\(|foreignObject|feImage', re.I)


def pixels(img):
    """The image's (r, g, b) tuples, row by row, on Pillow before and after 12."""
    flat = getattr(img, 'get_flattened_data', None)
    return list(flat() if flat is not None else img.getdata())


def crop_to_aspect(img):
    """Center-crops to an aspect between MIN_ASPECT and MAX_ASPECT."""
    w, h = img.size
    aspect = w / h
    if aspect < MIN_ASPECT:
        nh = round(w / MIN_ASPECT)
        top = (h - nh) // 2
        return img.crop((0, top, w, top + nh))
    if aspect > MAX_ASPECT:
        nw = round(h * MAX_ASPECT)
        left = (w - nw) // 2
        return img.crop((left, 0, left + nw, h))
    return img


class Sat:
    """Summed-area tables of r, g, b and their squares, for O(1) cell sums."""

    def __init__(self, img):
        self.w, self.h = img.size
        px = pixels(img)
        self.px = px
        stride = self.w + 1
        self.stride = stride
        tables = [[0] * (stride * (self.h + 1)) for _ in range(7)]
        for y in range(self.h):
            run = [0] * 7
            row = y * self.w
            above = y * stride
            here = (y + 1) * stride
            for x in range(self.w):
                r, g, b = px[row + x]
                vals = (1, r, g, b, r * r, g * g, b * b)
                for k in range(7):
                    run[k] += vals[k]
                    tables[k][here + x + 1] = tables[k][above + x + 1] + run[k]
        self.t = tables

    def sums(self, x0, y0, x1, y1):
        s = self.stride
        a, b, c, d = y0 * s + x0, y0 * s + x1, y1 * s + x0, y1 * s + x1
        return [t[d] - t[b] - t[c] + t[a] for t in self.t]

    def sse(self, x0, y0, x1, y1):
        n, r, g, b, rr, gg, bb = self.sums(x0, y0, x1, y1)
        if n == 0:
            return 0.0
        return (rr - r * r / n) + (gg - g * g / n) + (bb - b * b / n)


def quadtree(sat, leaves):
    """Splits the cell with the most colour error until there are `leaves` cells."""
    w, h = sat.w, sat.h
    # Start from a coarse grid of near-square cells.
    cols = 8
    rows = max(1, round(cols * h / w))
    cells = []
    for j in range(rows):
        for i in range(cols):
            cells.append((i * w // cols, j * h // rows, (i + 1) * w // cols, (j + 1) * h // rows))
    heap = [(-sat.sse(*c), c) for c in cells]
    heapq.heapify(heap)
    done = []
    while heap and len(heap) + len(done) < leaves:
        err, (x0, y0, x1, y1) = heapq.heappop(heap)
        if x1 - x0 < 2 * MIN_CELL or y1 - y0 < 2 * MIN_CELL or err == 0:
            done.append((x0, y0, x1, y1))
            continue
        mx, my = (x0 + x1) // 2, (y0 + y1) // 2
        for c in ((x0, y0, mx, my), (mx, y0, x1, my), (x0, my, mx, y1), (mx, my, x1, y1)):
            heapq.heappush(heap, (-sat.sse(*c), c))
    return done + [c for _, c in heap]


def triangles(sat, cell):
    """The cell's two triangles, split along the diagonal that keeps more detail."""
    x0, y0, x1, y1 = cell
    w, h = x1 - x0, y1 - y0
    # acc[diagonal][side] = [n, r, g, b, rr, gg, bb]
    acc = [[[0] * 7 for _ in range(2)] for _ in range(2)]
    px = sat.px
    for y in range(y0, y1):
        fy = (y - y0 + 0.5) / h
        row = y * sat.w
        for x in range(x0, x1):
            fx = (x - x0 + 0.5) / w
            r, g, b = px[row + x]
            vals = (1, r, g, b, r * r, g * g, b * b)
            # Diagonal 0 runs top-left to bottom-right, diagonal 1 top-right to bottom-left.
            for d, side in ((0, fx > fy), (1, fx + fy > 1)):
                a = acc[d][side]
                for k in range(7):
                    a[k] += vals[k]

    def err(a):
        n = a[0]
        return 0 if n == 0 else sum(a[4 + k] - a[1 + k] ** 2 / n for k in range(3))

    def mean(a, fallback):
        return fallback if a[0] == 0 else tuple(a[1 + k] / a[0] for k in range(3))

    whole = sat.sums(x0, y0, x1, y1)
    avg = tuple(whole[1 + k] / whole[0] for k in range(3))
    d = 0 if err(acc[0][0]) + err(acc[0][1]) <= err(acc[1][0]) + err(acc[1][1]) else 1
    tl, tr, br, bl = (x0, y0), (x1, y0), (x1, y1), (x0, y1)
    if d == 0:
        # side False: below the diagonal (bottom-left), True: above (top-right)
        return [((tl, br, bl), mean(acc[0][0], avg)), ((tl, tr, br), mean(acc[0][1], avg))]
    return [((tl, tr, bl), mean(acc[1][0], avg)), ((tr, br, bl), mean(acc[1][1], avg))]


def short_hex(rgb):
    """#rgb, four bits a channel: the blur over it hides the steps."""
    return '#' + ''.join('%x' % max(0, min(15, round(c / 17))) for c in rgb)


def render(sat, cells, scale, vb_w, vb_h):
    """The SVG text for these cells, one path per colour."""
    groups = {}
    for cell in cells:
        for pts, rgb in triangles(sat, cell):
            p = [(round(x * scale), round(y * scale)) for x, y in pts]
            seg = 'M%d %dL%d %dL%d %dZ' % (p[0] + p[1] + p[2])
            groups.setdefault(short_hex(rgb), []).append(seg)
    sizes = sorted((c[2] - c[0]) * scale for c in cells)
    grain = round(sizes[len(sizes) // 2]) if sizes else 0
    avg = sat.sums(0, 0, sat.w, sat.h)
    base = short_hex(tuple(avg[1 + k] / avg[0] for k in range(3)))
    out = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" preserveAspectRatio="xMidYMid slice"'
        ' data-facet-wall="1" data-grain="%d">' % (vb_w, vb_h, grain),
        '<rect width="%d" height="%d" fill="%s"/>' % (vb_w, vb_h, base),
        '<g shape-rendering="crispEdges">',
    ]
    # The commonest colours first, so a big flat field draws under the detail.
    for color, segs in sorted(groups.items(), key=lambda kv: -len(kv[1])):
        out.append('<path fill="%s" d="%s"/>' % (color, ''.join(segs)))
    out.append('</g>')
    out.append('</svg>')
    return '\n'.join(out), sum(len(s) for s in groups.values())


def palette_info(img, src_size, vb_w, vb_h, tris, chars, grain):
    """Average and dominant colours, for the lead's tint and glow."""
    small = img.copy()
    small.thumbnail((128, 128))
    px = pixels(small)
    n = len(px)
    avg = tuple(round(sum(p[k] for p in px) / n) for k in range(3))
    lum = (0.2126 * avg[0] + 0.7152 * avg[1] + 0.0722 * avg[2]) / 255
    q = small.quantize(colors=6, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette() or []
    counts = sorted(q.getcolors() or [], reverse=True)
    dominant = []
    for count, idx in counts:
        rgb = tuple(pal[idx * 3: idx * 3 + 3])
        dominant.append({'color': '#%02x%02x%02x' % rgb, 'share': round(count / n, 3)})

    return {
        'average': '#%02x%02x%02x' % avg,
        'luminance': round(lum, 3),
        'isDark': lum < 0.5,
        'dominant': dominant,
        'source': {'width': src_size[0], 'height': src_size[1]},
        'viewBox': [0, 0, vb_w, vb_h],
        'triangles': tris,
        'chars': chars,
        'grain': grain,
    }


def vectorize(path, max_chars=MAX_CHARS, vb_w=1600):
    """The SVG text and colour info for one image file."""
    with Image.open(path) as opened:
        src = ImageOps.exif_transpose(opened)
        src_size = src.size
        img = src.convert('RGB')
    img = crop_to_aspect(img)
    aspect = img.width / img.height
    work_h = max(8, round(WORK_WIDTH / aspect))
    work = img.resize((WORK_WIDTH, work_h), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    sat = Sat(work)
    scale = vb_w / WORK_WIDTH
    vb_h = round(work_h * scale)
    leaves = max(64, max_chars // 48)
    for _ in range(12):
        cells = quadtree(sat, leaves)
        svg, _ = render(sat, cells, scale, vb_w, vb_h)
        if len(svg) <= max_chars:
            break
        leaves = max(16, int(leaves * max_chars / len(svg) * 0.96))
    else:
        raise RuntimeError('could not fit the picture under %d characters' % max_chars)
    grain = int(re.search(r'data-grain="(\d+)"', svg).group(1))
    info = palette_info(img, src_size, vb_w, vb_h, len(cells) * 2, len(svg), grain)
    return svg, info


def check(svg, max_chars=MAX_CHARS):
    """Problems the engine or the brief would refuse, as a list of strings."""
    problems = []
    if len(svg) > max_chars:
        problems.append('%d characters, over %d' % (len(svg), max_chars))
    m = FORBIDDEN.search(svg)
    if m:
        problems.append('holds %r' % m.group(0))
    if not svg.startswith('<svg ') or not svg.endswith('</svg>'):
        problems.append('not one <svg> element')
    if 'preserveAspectRatio="xMidYMid slice"' not in svg:
        problems.append('no xMidYMid slice')
    vb = re.search(r'viewBox="0 0 (\d+) (\d+)"', svg)
    if not vb or not MIN_ASPECT - 0.01 <= int(vb.group(1)) / int(vb.group(2)) <= MAX_ASPECT + 0.01:
        problems.append('viewBox is not 16:9-ish')
    if '&' in svg or '\\' in svg:
        problems.append('holds & or a backslash')
    return problems


def write(svg, info, out_svg, out_json):
    for target in (out_svg, out_json):
        if target and os.path.dirname(os.path.abspath(target)):
            os.makedirs(os.path.dirname(os.path.abspath(target)), exist_ok=True)
    with open(out_svg, 'w', encoding='utf-8', newline='\n') as f:
        f.write(svg)
    if out_json:
        with open(out_json, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(info, f, indent=2)
            f.write('\n')


def synthetic(path, size):
    """A test picture: a dusk gradient, a sun and hills, drawn here."""
    w, h = size
    img = Image.new('RGB', size)
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / h
        d.line([(0, y), (w, y)], fill=(round(30 + 180 * t), round(20 + 70 * t), round(80 + 40 * (1 - t))))
    d.ellipse((w * 0.6, h * 0.2, w * 0.8, h * 0.2 + w * 0.2), fill=(250, 200, 120))
    d.polygon([(0, h), (0, h * 0.7), (w * 0.3, h * 0.55), (w * 0.7, h * 0.8), (w, h * 0.6), (w, h)], fill=(20, 24, 40))
    for i in range(40):
        x, y = (i * 97) % w, (i * 53) % (h // 2)
        d.ellipse((x, y, x + 3, y + 3), fill=(255, 255, 255))
    img.save(path)


def self_test():
    with tempfile.TemporaryDirectory() as tmp:
        ok = True
        for size, budget in (((1920, 1080), MAX_CHARS), ((900, 1600), 40_000), ((3000, 900), 20_000)):
            src = os.path.join(tmp, 'pic.png')
            synthetic(src, size)
            svg, info = vectorize(src, budget)
            out_svg, out_json = os.path.join(tmp, 'w.svg'), os.path.join(tmp, 'w.json')
            write(svg, info, out_svg, out_json)
            with open(out_svg, encoding='utf-8') as f:
                again = f.read()
            with open(out_json, encoding='utf-8') as f:
                meta = json.load(f)
            problems = check(again, budget)
            if again != svg:
                problems.append('file differs from the text')
            if not re.fullmatch(r'#[0-9a-f]{6}', meta['average']) or not meta['dominant']:
                problems.append('bad colour info')
            if meta['triangles'] < 200:
                problems.append('only %d triangles' % meta['triangles'])
            print('%-10s %6d chars %5d triangles grain %3d avg %s %s' % (
                '%dx%d' % size, len(svg), meta['triangles'], meta['grain'], meta['average'],
                'ok' if not problems else '; '.join(problems)))
            ok = ok and not problems
    print('self-test', 'passed' if ok else 'FAILED')
    return 0 if ok else 1


def main(argv):
    ap = argparse.ArgumentParser(description='Redraw a local picture as a pure-vector Facet wallpaper.')
    ap.add_argument('image', nargs='?')
    ap.add_argument('out_svg', nargs='?')
    ap.add_argument('--json', dest='out_json', help='where to write the colour info')
    ap.add_argument('--max-chars', type=int, default=MAX_CHARS)
    ap.add_argument('--width', type=int, default=1600, help='viewBox width')
    ap.add_argument('--self-test', action='store_true')
    args = ap.parse_args(argv)
    if args.self_test:
        return self_test()
    if not args.image or not args.out_svg:
        ap.error('give an image and an output .svg path')
    svg, info = vectorize(args.image, args.max_chars, args.width)
    problems = check(svg, args.max_chars)
    if problems:
        print('refused: ' + '; '.join(problems), file=sys.stderr)
        return 1
    write(svg, info, args.out_svg, args.out_json)
    print('%s: %d chars, %d triangles, average %s' % (args.out_svg, len(svg), info['triangles'], info['average']))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
