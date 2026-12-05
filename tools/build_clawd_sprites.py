"""Builds hooks/clawd-sprites.js (personal use only, see NOTICE) from agy-claude-style crab-assets.js.

Each PNG sprite sheet (body + ink mask) is decoded and every frame is redrawn as
pure-vector paths, one path per color, so the desktop app can draw it as an SVG.
Frames play with CSS: each frame group is shown for one 80 ms slice of the loop.
"""
import base64, io, json, re, sys
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
src = open(SRC, encoding='utf-8').read()
SHEETS = json.loads(re.search(r'const CRAB_SHEETS = (\{.*?\n\});', src, re.S).group(1))
URLS = json.loads(re.search(r'const CRAB_SHEET_URLS = (\{.*?\n\});', src, re.S).group(1))
FRAME_MS = int(re.search(r'const CRAB_FRAME_MS = (\d+)', src).group(1))
GUTTER = int(re.search(r'const CRAB_GUTTER = (\d+)', src).group(1))

# The canvas every sheet's box sits in, cropped to where any crab pixel lands.
VIEW_X, VIEW_W, VIEW_H = 12, 44, 36
CLASS_OF = {(217, 119, 87): 'b', (185, 96, 63): 's', (20, 20, 19): 'e'}

# Which animations Facet uses, and the most frames each keeps (longer ones are
# sampled evenly, each kept frame held longer, so the loop keeps its timing).
WANT = {
    'idle': 24, 'idle-look': 16, 'thinking': 24, 'typing': 6, 'happy': 16,
    'sleeping': 16, 'compacting': 20, 'error': 12, 'poke-left': 10,
}


def load(name, layer):
    data = URLS[name][layer].split(',', 1)[1]
    return Image.open(io.BytesIO(base64.b64decode(data))).convert('RGBA')


def runs_path(pixels, ox, oy):
    """'M x y h n v 1 h -n z' for each horizontal run of set pixels."""
    rows = {}
    for (x, y) in pixels:
        rows.setdefault(y, []).append(x)
    out = []
    for y in sorted(rows):
        xs = sorted(rows[y])
        start = prev = xs[0]
        for x in xs[1:] + [None]:
            if x is not None and x == prev + 1:
                prev = x
                continue
            n = prev - start + 1
            out.append(f'M{start + ox} {y + oy}h{n}v1h-{n}z')
            if x is not None:
                start = prev = x
    return ''.join(out)


def frames_of(name):
    meta = SHEETS[name]
    bx, by, bw, bh = meta['box']
    cw, ch = bw + 2 * GUTTER, bh + 2 * GUTTER
    body, ink = load(name, 'body'), load(name, 'ink')
    cols = body.width // cw
    frames = []
    for i in range(meta['frames']):
        cx, cy = (i % cols) * cw + GUTTER, (i // cols) * ch + GUTTER
        groups = {}
        for y in range(bh):
            for x in range(bw):
                r, g, b, a = body.getpixel((cx + x, cy + y))
                if a > 0:
                    groups.setdefault(CLASS_OF.get((r, g, b), 'b'), []).append((x, y))
                if ink.getpixel((cx + x, cy + y))[3] > 0:
                    groups.setdefault('i', []).append((x, y))
        frames.append({k: runs_path(v, bx, by) for k, v in groups.items()})
    return frames, meta['still']


def build(name, keep):
    frames, still = frames_of(name)
    step = max(1, -(-len(frames) // keep))
    picked = frames[::step]
    still = min(still // step, len(picked) - 1)
    hold = FRAME_MS * step
    total = hold * len(picked)
    return picked, still, hold, total


def svg_body(name, keep, cls):
    """The <g> groups of one animation; the still frame shows with motion removed."""
    picked, still, hold, total = build(name, keep)
    share = 100 / len(picked)
    css = (f'.{cls} > g {{ opacity: 0; animation: {cls}-f {total}ms step-end infinite; }}\n'
           f'@keyframes {cls}-f {{ 0% {{ opacity: 1; }} {share:.4f}% {{ opacity: 0; }} 100% {{ opacity: 0; }} }}\n')
    groups = []
    for i, f in enumerate(picked):
        paths = ''.join(f'<path class="{k}" d="{d}"/>' for k, d in f.items() if d)
        delay = i * hold - total
        rest = ' style="opacity:1"' if i == still else ''
        groups.append(f'<g style="animation-delay:{delay}ms"{rest}>{paths}</g>'.replace(
            f'<g style="animation-delay:{delay}ms" style="opacity:1">',
            f'<g class="still" style="animation-delay:{delay}ms">'))
    return css, f'<g class="{cls}">' + ''.join(groups) + '</g>'


def assemble(main, extra=None):
    css_main, g_main = svg_body(main, WANT[main], 'm')
    css_hover, g_hover = ('', '')
    if extra:
        css_hover, g_hover = svg_body(extra, WANT[extra], 'p')
    hover = ('.p { display: none; }\n.crab:hover .m { display: none; }\n.crab:hover .p { display: inline; }\n'
             if extra else '')
    style = (
        '.b { fill: #d97757; } .s { fill: #b9603f; } .e { fill: #141413; } .i { fill: #f2efe9; }\n'
        '@media (prefers-color-scheme: light) { .i { fill: #1c1814; } }\n'
        + css_main + css_hover + hover
        + '.crab g.still { opacity: 1; }\n'
    )
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VIEW_X} 0 {VIEW_W} {VIEW_H}" '
            f'shape-rendering="crispEdges"><style>\n{style}</style>'
            f'<g class="crab">{g_main}{g_hover}</g></svg>')


STATES = {
    'idle': ('idle', 'poke-left'),
    'look': ('idle-look', 'poke-left'),
    'thinking': ('thinking', None),
    'typing': ('typing', None),
    'happy': ('happy', None),
    'sleeping': ('sleeping', 'poke-left'),
    'compacting': ('compacting', None),
    'error': ('error', None),
}

lines = [
    '// NOT covered by GPL-3.0 or MIT. Clawd, the pixel crab, is a character of Anthropic and',
    '// all rights in it remain with Anthropic (see the crab artwork notice in',
    '// Nwflower/dsh-claude-style LICENSE, quoted in NOTICE). For personal use in your own',
    '// Claude Code only: leave this file out of anything you publish or share.',
    '// Source: 0DNANCY/agy-claude-style crab-assets.js (sheets drawn after the character',
    '// by Nwflower/dsh-claude-style). Generated 2026-12-04 by tools/build_clawd_sprites.py,',
    '// which redraws each PNG frame as vector paths played with CSS.',
    '// Facet is not affiliated with or endorsed by Anthropic.',
    '',
    '/** One SVG per crab state, 44 x 36 sprite pixels. */',
    'export const CLAWD = {',
]
for state, (main, extra) in STATES.items():
    svg = assemble(main, extra)
    assert '<image' not in svg and 'href' not in svg and 'script' not in svg
    print(f'{state:11s} {len(svg):6d} chars')
    lines.append(f'  {json.dumps(state)}: {json.dumps(svg)},')
lines += ['}', '', f'export const CLAWD_VIEW = {{ width: {VIEW_W}, height: {VIEW_H} }}', '']
open(OUT, 'w', encoding='utf-8').write('\n'.join(lines))
