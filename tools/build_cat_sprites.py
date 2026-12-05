# SPDX-License-Identifier: GPL-3.0-only
# Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
# Copyright (C) 2026 RMvdesi (the purple pixel cat: palette, ears, body, tail, paws
# and sleeping eyes from dual-mascot-rig.js, `k.*` atlas parts and `cat` palette)
# Modified 2026-12-04: new generator. Prism's cat borrows Clawd's legs, mouth, open
# eyes and shadow; those are redrawn here for the cat, so nothing of Clawd remains.
# Poses are composed per state and written to hooks/cat-sprites.js as vector paths
# played with CSS.
#
# Run: python -I tools/build_cat_sprites.py hooks/cat-sprites.js
import json
import sys

OUT = sys.argv[1]
TICK = 100  # ms, as Prism's rig

# Prism's `cat` palette (#947fd6 body, s shadow, o eye, k, q/Q lights) plus the
# shared prop palette's p (blush pink). `i` is ink for symbols: light on dark.
COLORS = {'#': '#947fd6', 's': '#735eb5', 'o': '#141413', 'k': '#a89fc4',
          'q': '#b6a7e6', 'Q': '#d9cff6', 'p': '#ef9aa6'}


def part(ox, oy, *rows):
    return (ox, oy, rows)


# --- Prism's own cat parts (k.ears, k.body, k.eyes, k.paws, k.tail) ---------
EARS = {
    'stand': part(2, -1, '#..........#', '##........##'),
    'twitchL': part(2, -1, '...........#', '##........##'),
    'airplane': part(0, 0, '##............##', '###..........###'),
    'flat': part(1, 6, '#............#'),
}
EARS['loaf'] = (2, 1, EARS['stand'][2])
BODY = {
    'stand': part(2, 1, *['############'] * 7),
    'loaf': part(1, 4, '.' + 's' * 12 + '.', *['##############'] * 5),
    'leanR': part(2, 1, *['.############'] * 4, *['############.'] * 3),
}
EYES_SHUT = {
    'loafShut': part(3, 6, 'oo......oo'),
}
PAWS = {
    'none': None,
    'groom1': part(12, 4, 'ss', 'ss'),
    'groom2': part(12, 3, 'ss', 'ss'),
    'cheer': part(0, 2, '#..............#', '#..............#'),
    'up': part(0, -1, '##............##', '##............##'),
    'write1': part(13, 5, 'ss', 'ss'),
    'write2': part(14, 6, 'ss', 'ss'),
}
TAIL = {
    'up': part(14, 3, '.s', '.#', '.#', '##'),
    'sway': part(14, 3, '.#', '.#', 's#', '#.'),
    'curl': part(14, 4, '##', '.#', 's#'),
    'loaf': part(14, 6, '.#', '.#', 's#'),
    'puff': part(14, 2, '.#', '##', '##', 's#', '#.'),
}

# --- Facet's own drawings for what Prism took from Clawd ----------------------
EYES = {
    # 2x2 eyes with a light catch in the top-left pixel.
    'open': part(4, 3, 'Qo....Qo', 'oo....oo'),
    'lookL': part(3, 3, 'Qo....Qo', 'oo....oo'),
    'lookR': part(5, 3, 'Qo....Qo', 'oo....oo'),
    'up': part(4, 2, 'Qo....Qo', 'oo....oo'),
    'down': part(4, 4, 'Qo....Qo', 'oo....oo'),
    'blink': part(4, 4, 'oo....oo'),
    'happy': part(3, 3, '.o......o.', 'o.o....o.o'),
    'cross': part(3, 3, 'o.o....o.o', '.o......o.', 'o.o....o.o'),
    'squint': part(4, 4, 'oo....oo'),
}
EYES.update(EYES_SHUT)
MOUTH = {
    # A small omega mouth and pink cheeks.
    'w': part(3, 5, 'p..s..s...p', '....ss.....'),
    'o': part(3, 5, 'p...ss....p', '....ss.....'),
    'loaf': part(6, 8, 's..s', '.ss.'),
}
LEGS = {
    # Four stubby legs with light toe beans.
    'stand': part(2, 8, '##.##..##.##', 'qq.qq..qq.qq'),
    'crouch': part(2, 8, 'qq.qq..qq.qq'),
    'none': None,
}
SYMBOLS = {
    'z': ('iii', '.i.', 'iii'),
    'Z': ('iiii', '..i.', '.i..', 'iiii'),
    'dot': ('i',),
    'q': ('iii', '..i', '.i.', '...', '.i.'),
    'bang': ('i', 'i', '.', 'i'),
    'spark': ('.i.', 'iii', '.i.'),
}

# The canvas: x -1..18, y -7..9 (sprite pixels).
VX, VY, VW, VH = -1, -7, 20, 17
SCALE = 3


def compose(body='stand', ears='stand', eyes='open', mouth='w', legs='stand', paws='none',
            tail='up', dy=0, symbols=()):
    pixels = {}

    def paint(p, extra_dy=dy):
        if p is None:
            return
        ox, oy, rows = p
        for ry, row in enumerate(rows):
            for rx, ch in enumerate(row):
                if ch != '.':
                    pixels[(ox + rx, oy + ry + extra_dy)] = ch

    paint(LEGS[legs], 0 if legs != 'none' else dy)
    paint(TAIL[tail])
    paint(BODY[body])
    paint(EARS[ears])
    paint(PAWS[paws])
    paint(EYES[eyes])
    paint(MOUTH[mouth])
    for name, sx, sy in symbols:
        for ry, row in enumerate(SYMBOLS[name]):
            for rx, ch in enumerate(row):
                if ch != '.':
                    pixels[(sx + rx, sy + ry)] = 'i'
    return pixels


def F(hold, **pose):
    return (hold, compose(**pose))


# --- States, in ticks of 100 ms ---------------------------------------------
STATES = {
    'idle': [
        F(6, tail='up'), F(6, tail='sway'), F(1, tail='sway', eyes='blink'), F(5, tail='sway'),
        F(6, tail='up'), F(3, tail='sway', ears='twitchL'), F(3, tail='sway'),
    ],
    'look': [
        F(5, eyes='lookL', tail='sway'), F(3, eyes='open', tail='up'),
        F(5, eyes='lookR', tail='sway'), F(1, eyes='blink', tail='sway'), F(3, eyes='open', tail='up'),
    ],
    'thinking': [
        F(4, body='leanR', eyes='up', mouth='o', tail='curl', symbols=[('dot', 15, -2)]),
        F(4, body='leanR', eyes='up', mouth='o', tail='curl', symbols=[('dot', 15, -2), ('dot', 16, -4)]),
        F(4, body='leanR', eyes='up', mouth='o', tail='curl',
          symbols=[('dot', 15, -2), ('dot', 16, -4), ('q', 15, -7)]),
        F(1, body='leanR', eyes='blink', mouth='o', tail='curl',
          symbols=[('dot', 15, -2), ('dot', 16, -4), ('q', 15, -7)]),
        F(5, body='leanR', eyes='up', mouth='o', tail='sway',
          symbols=[('dot', 15, -2), ('dot', 16, -4), ('q', 15, -7)]),
    ],
    'typing': [
        F(2, eyes='down', paws='write1', tail='sway'),
        F(2, eyes='down', paws='write2', tail='sway', dy=1, legs='stand'),
        F(2, eyes='down', paws='write1', tail='up'),
        F(2, eyes='down', paws='write2', tail='up', dy=1, legs='stand'),
    ],
    'happy': [
        F(2, eyes='happy', legs='crouch', dy=1, tail='puff'),
        F(2, eyes='happy', paws='up', dy=-2, tail='puff', symbols=[('spark', -1, -5)]),
        F(2, eyes='happy', paws='up', dy=-3, tail='puff', symbols=[('spark', 16, -6)]),
        F(2, eyes='happy', paws='cheer', dy=-1, tail='up'),
        F(4, eyes='happy', tail='sway'),
    ],
    'sleeping': [
        F(8, body='loaf', ears='loaf', eyes='loafShut', mouth='loaf', legs='none', tail='loaf',
          symbols=[('z', 15, -1)]),
        F(8, body='loaf', ears='loaf', eyes='loafShut', mouth='loaf', legs='none', tail='loaf',
          symbols=[('z', 15, -1), ('Z', 16, -6)]),
        F(8, body='loaf', ears='loaf', eyes='loafShut', mouth='loaf', legs='none', tail='loaf',
          symbols=[('Z', 16, -6)]),
    ],
    'compacting': [
        F(3, eyes='squint', paws='groom1', tail='curl'),
        F(3, eyes='squint', paws='groom2', tail='curl'),
        F(3, eyes='squint', paws='groom1', tail='sway'),
        F(3, eyes='blink', paws='groom2', tail='sway', symbols=[('spark', 16, -3)]),
    ],
    'error': [
        F(4, ears='flat', eyes='cross', mouth='o', tail='puff', symbols=[('bang', 16, -4)]),
        F(4, ears='flat', eyes='cross', mouth='o', tail='puff', dy=1, symbols=[('bang', 16, -4)]),
    ],
}
# Hover: a poke makes the cat flatten its ears and squint.
POKE = [F(3, ears='airplane', eyes='squint', tail='puff'), F(3, ears='airplane', eyes='happy', tail='sway')]


def paths(pixels):
    by = {}
    for (x, y), ch in pixels.items():
        by.setdefault(ch, {}).setdefault(y, []).append(x)
    out = {}
    for ch, rows in by.items():
        d = []
        for y in sorted(rows):
            xs = sorted(rows[y])
            start = prev = xs[0]
            for x in xs[1:] + [None]:
                if x is not None and x == prev + 1:
                    prev = x
                    continue
                n = prev - start + 1
                d.append(f'M{start} {y}h{n}v1h-{n}z')
                if x is not None:
                    start = prev = x
        out[ch] = ''.join(d)
    return out


CLASS = {'#': 'b', 's': 's', 'o': 'e', 'k': 'k', 'q': 'l', 'Q': 'h', 'p': 'p', 'i': 'i'}


def layer(frames, cls):
    total = sum(h for h, _ in frames)
    css, groups, at = [], [], 0
    for n, (hold, pixels) in enumerate(frames):
        a, b = at * 100 / total, (at + hold) * 100 / total
        name = f'{cls}{n}'
        if a == 0:
            css.append(f'@keyframes {name} {{ 0% {{ opacity: 1; }} {b:.3f}% {{ opacity: 0; }} 100% {{ opacity: 0; }} }}')
        else:
            css.append(f'@keyframes {name} {{ 0% {{ opacity: 0; }} {a:.3f}% {{ opacity: 1; }} '
                       f'{b:.3f}% {{ opacity: 0; }} 100% {{ opacity: 0; }} }}')
        body = ''.join(f'<path class="{CLASS[ch]}" d="{d}"/>' for ch, d in paths(pixels).items())
        rest = ' still' if n == 0 else ''
        groups.append(f'<g class="f{rest}" style="animation: {name} {total * TICK}ms step-end infinite">{body}</g>')
        at += hold
    return '\n'.join(css), f'<g class="{cls}">' + ''.join(groups) + '</g>'


def svg(state):
    css_m, g_m = layer(STATES[state], 'm')
    css_p, g_p = layer(POKE, 'p')
    fills = ' '.join(f'.{CLASS[ch]} {{ fill: {c}; }}' for ch, c in COLORS.items())
    style = (
        f'{fills} .i {{ fill: #e9e4ff; }}\n'
        '@media (prefers-color-scheme: light) { .i { fill: #4b3a8f; } }\n'
        '.f { opacity: 0; }\n'
        f'{css_m}\n{css_p}\n'
        '.p { display: none; }\n'
        '.cat:hover .m { display: none; }\n'
        '.cat:hover .p { display: inline; }\n'
        '.cat g.still { opacity: 1; }\n'
    )
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VX} {VY} {VW} {VH}" '
            f'width="{VW * SCALE}" height="{VH * SCALE}" shape-rendering="crispEdges">'
            f'<style>\n{style}</style><g class="cat">{g_m}{g_p}</g></svg>')


lines = [
    '// SPDX-License-Identifier: GPL-3.0-only',
    '// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)',
    '// Copyright (C) 2026 RMvdesi (the purple pixel cat of dual-mascot-rig.js)',
    '// Modified 2026-12-04: generated by tools/build_cat_sprites.py. The parts Prism',
    '// borrowed from Clawd (legs, mouth, open eyes, shadow) are redrawn for the cat;',
    '// poses per state are vector paths played with CSS. Do not edit by hand.',
    '',
    "/** One SVG per state; each carries its own width and height in CSS px. */",
    'export const CAT = {',
]
for state in STATES:
    s = svg(state)
    assert '<image' not in s and 'href' not in s and 'script' not in s
    print(f'{state:11s} {len(s):6d} chars')
    lines.append(f'  {json.dumps(state)}: {json.dumps(s)},')
lines += ['}', '', f'export const CAT_SIZE = {{ width: {VW * SCALE}, height: {VH * SCALE} }}', '']
open(OUT, 'w', encoding='utf-8').write('\n'.join(lines))
