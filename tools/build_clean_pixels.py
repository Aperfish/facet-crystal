# SPDX-License-Identifier: GPL-3.0-only
# Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
# Copyright (C) 2026 RMvdesi (the PixelClip format and clip names of Prism's companion stage)
# Modified 2026-12-05: new generator for Facet's own companions, Shard (a prism crystal) and
# Mochi (a purple cat). Every pixel here is drawn fresh: Mochi reuses only the eyes, mouth and
# legs Facet drew in tools/build_cat_sprites.py; its body, ears, tail and paws are new. No Clawd
# pixels and nothing traced from Prism's art. Writes hooks/clean-pixels.js in the same PixelClip
# format as hooks/prism-pixels.js.
#
# Run: python -I tools/build_clean_pixels.py hooks/clean-pixels.js
import json
import sys

OUT = sys.argv[1]
TICK = 100  # ms per tick

# Palette keys -> (dark scheme, light scheme). Light variants are deeper so the sprites
# keep their edges over pale glass.
COLORS = {
    # Shard
    'A': ('#5cc6fc', '#2b9fe0'),  # cyan facet
    'B': ('#4285f4', '#2f6ad8'),  # blue core
    'C': ('#9b72cb', '#7a4fb8'),  # violet facet
    'D': ('#2b5fc9', '#1d4497'),  # deep edge
    'W': ('#ffffff', '#ffffff'),  # glint
    'e': ('#141a2e', '#0f1426'),  # Shard's eyes
    # Mochi
    'M': ('#9d8ae0', '#8670d2'),  # fur
    'S': ('#7660c4', '#5a43a6'),  # stripes, shade
    'L': ('#cbbff4', '#b3a3ee'),  # belly, toe beans
    'Q': ('#e6defb', '#f3efff'),  # eye catch-light
    'o': ('#1d1a2e', '#141223'),  # Mochi's eyes, mouth
    'p': ('#ef9aa6', '#e07888'),  # blush, inner ear
    # shared
    'h': ('#14141326', '#14141333'),  # floor shadow
}
KEYS = list(COLORS)
INDEX = {k: i for i, k in enumerate(KEYS)}


def part(ox, oy, *rows):
    return (ox, oy, rows)


# --- Shard ------------------------------------------------------------------
SHARD_BODY = {
    'stand': part(3, 0,
                  '....AB....',
                  '...AWBB...',
                  '..AAWBBC..',
                  '.AAABBBCC.',
                  'AAABBBBCCC',
                  'AAABBBBCCC',
                  'DAABBBBCCD',
                  '.DABBBBCD.',
                  '..DDBBDD..'),
    'squash': part(3, 2,
                   '...AWBC...',
                   '.AAAWBBCC.',
                   'AAABBBBCCC',
                   'AAABBBBCCC',
                   'DAABBBBCCD',
                   '.DABBBBCD.',
                   '..DDBBDD..'),
    'tall': part(3, -1,
                 '....AB....',
                 '....WB....',
                 '...AWBB...',
                 '..AAWBBC..',
                 '.AAABBBCC.',
                 'AAABBBBCCC',
                 'AAABBBBCCC',
                 'DAABBBBCCD',
                 '.DABBBBCD.',
                 '..DDBBDD..'),
    'flat': part(2, 5,
                 '..AAAWBBBC..',
                 'AAAABBBBBCCC',
                 'AAAABBBBBCCC',
                 'DAAABBBBBCCD',
                 '.DDDBBBBDDD.'),
}
SHARD_EYES = {
    'open': [part(6, 4, 'e', 'e'), part(9, 4, 'e', 'e')],
    'lookL': [part(5, 4, 'e', 'e'), part(8, 4, 'e', 'e')],
    'lookR': [part(7, 4, 'e', 'e'), part(10, 4, 'e', 'e')],
    'up': [part(6, 3, 'e', 'e'), part(9, 3, 'e', 'e')],
    'down': [part(6, 5, 'e', 'e'), part(9, 5, 'e', 'e')],
    'blink': [part(5, 5, 'ee'), part(9, 5, 'ee')],
    'happy': [part(4, 4, '.e.', 'e.e'), part(9, 4, '.e.', 'e.e')],
    'cross': [part(4, 3, 'e.e', '.e.', 'e.e'), part(9, 3, 'e.e', '.e.', 'e.e')],
    'wide': [part(5, 4, 'eW', 'ee'), part(9, 4, 'eW', 'ee')],
    'squint': [part(5, 4, 'e.', '.e', 'e.'), part(9, 4, '.e', 'e.', '.e')],
    'angry': [part(5, 4, 'e.', 'ee'), part(9, 4, '.e', 'ee')],
    'worry': [part(5, 4, '.e', 'ee'), part(9, 4, 'e.', 'ee')],
    'flat': [part(5, 7, 'ee'), part(10, 7, 'ee')],
}
SHARD_MOUTH = {
    'none': None,
    'o': part(7, 7, 'ee'),
    'open': part(7, 6, 'ee', 'ee'),
    'smile': part(6, 6, 'e..e', '.ee.'),
}
# Two orbiting splinters stand in for hands: (left, right) top-left pixels.
ORB = ('W', 'A')
SHARD_ORBS = {
    'rest': ((1, 5), (14, 5)),
    'up': ((1, 1), (14, 1)),
    'cheer': ((0, 2), (15, 2)),
    'type1': ((2, 7), (13, 6)),
    'type2': ((2, 6), (13, 7)),
    'salute': ((1, 5), (12, 1)),
    'chin': ((1, 5), (12, 5)),
    'floor': ((1, 8), (14, 8)),
    'hang': ((1, 7), (14, 7)),
    'hangL': ((0, 7), (13, 7)),
    'hangR': ((2, 7), (15, 7)),
    'none': None,
}
SHADOW = part(5, 9, 'hhhhhh')


def shard(body='stand', eyes='open', mouth='none', orbs='rest', dy=0, dx=0, orb_dy=0, shadow=True):
    px = {}

    def paint(p, ddx=dx, ddy=dy):
        if p is None:
            return
        ox, oy, rows = p
        for ry, row in enumerate(rows):
            for rx, ch in enumerate(row):
                if ch != '.':
                    px[(ox + rx + ddx, oy + ry + ddy)] = ch

    if shadow:
        paint(SHADOW, 0, 0)
    paint(SHARD_BODY[body])
    for e in SHARD_EYES[eyes]:
        paint(e)
    paint(SHARD_MOUTH[mouth])
    if SHARD_ORBS[orbs]:
        for (x, y) in SHARD_ORBS[orbs]:
            paint(part(x, y, *ORB), dx, dy + orb_dy)
    return px


# --- Mochi ------------------------------------------------------------------
MOCHI_BODY = {
    'stand': part(2, 1,
                  '.MMMSMMSMMM.',
                  'MMMMMSSMMMMM',
                  'MMMMMMMMMMMM',
                  'MMMMMMMMMMMM',
                  'MMMMMMMMMMMM',
                  'MMMMMMMMMMMM',
                  '.MMLLLLLLMM.'),
    'loaf': part(1, 4,
                 '.MMMMMSSMMMMM.',
                 'MMMMMMMMMMMMMM',
                 'MMMMMMMMMMMMMM',
                 'MMMMMMMMMMMMMM',
                 'MMMMMMMMMMMMMM',
                 '.LLMMMMMMMMLL.'),
    'flat': part(0, 6,
                 '..MMMMSSMMMMMM..',
                 'MMMMMMMMMMMMMMMM',
                 'MMMMMMMMMMMMMMMM',
                 '.LLMMMMMMMMMMLL.'),
}
MOCHI_EARS = {
    'stand': part(2, -1, '.M........M.', 'MpM......MpM'),
    'twitch': part(2, -1, '.M..........', 'MpM......MMM'),
    'flat': part(0, 1, 'MMp..........pMM'),
    'loaf': part(2, 2, '.M........M.', 'MpM......MpM'),
    'flatLow': part(0, 6, 'Mp............pM'),
}
# Facet's own eyes, mouth and legs from tools/build_cat_sprites.py ('#' -> M, 's' -> S, 'q' -> L).
MOCHI_EYES = {
    'open': part(4, 3, 'Qo....Qo', 'oo....oo'),
    'lookL': part(3, 3, 'Qo....Qo', 'oo....oo'),
    'lookR': part(5, 3, 'Qo....Qo', 'oo....oo'),
    'up': part(4, 2, 'Qo....Qo', 'oo....oo'),
    'down': part(4, 4, 'Qo....Qo', 'oo....oo'),
    'blink': part(4, 4, 'oo....oo'),
    'happy': part(3, 3, '.o......o.', 'o.o....o.o'),
    'cross': part(3, 3, 'o.o....o.o', '.o......o.', 'o.o....o.o'),
    'squint': part(4, 4, 'oo....oo'),
    'wide': part(4, 3, 'oo....oo', 'oo....oo'),
    'shut': part(4, 6, 'oo....oo'),
    'flat': part(4, 7, 'o.o....o.o'),
}
MOCHI_MOUTH = {
    'w': part(3, 5, 'p..S..S...p', '....SS.....'),
    'o': part(3, 5, 'p...SS....p', '....SS.....'),
    'loaf': part(3, 7, 'p..S..S...p', '....SS.....'),
    'none': None,
}
MOCHI_LEGS = {
    'stand': part(2, 8, 'MM.MM..MM.MM', 'LL.LL..LL.LL'),
    'crouch': part(2, 8, 'LL.LL..LL.LL'),
    'dangle': part(2, 8, '.M.M....M.M.', '.M.M....M.M.', '.L.L....L.L.'),
    'none': None,
}
MOCHI_TAIL = {
    'up': part(14, 1, '.L', '.M', 'SM', 'M.'),
    'sway': part(14, 2, 'L.', 'M.', 'MS', '.M'),
    'puff': part(14, 0, 'LL', 'MM', 'MM', 'SM', 'M.'),
    'down': part(14, 5, 'M.', 'MS', '.M'),
    'loaf': part(15, 5, 'L', 'M', 'M', 'S'),
    'loafTip': part(15, 4, 'L', 'M', 'M', 'S'),
    'flat': part(14, 4, '.L', 'M.'),
    'hang': part(14, 6, 'M.', 'M.', 'SL'),
}
MOCHI_PAWS = {
    'none': None,
    'up': [part(0, 0, 'LM', 'MM'), part(14, 0, 'ML', 'MM')],
    'salute': [part(12, -1, 'LM', 'M.')],
    'type1': [part(4, 7, 'LL'), part(10, 6, 'LL')],
    'type2': [part(4, 6, 'LL'), part(10, 7, 'LL')],
    'stretch': [part(0, 8, 'LLM'), part(13, 8, 'MLL')],
}


def mochi(body='stand', ears='stand', eyes='open', mouth='w', legs='stand', tail='up', paws='none',
          dy=0, dx=0, shadow=True):
    px = {}

    def paint(p, ddx=dx, ddy=dy):
        if p is None:
            return
        ox, oy, rows = p
        for ry, row in enumerate(rows):
            for rx, ch in enumerate(row):
                if ch != '.':
                    px[(ox + rx + ddx, oy + ry + ddy)] = ch

    if shadow and legs != 'dangle':
        paint(part(3, 9, '.hhhhhhhhh'), 0, 0)
    paint(MOCHI_LEGS[legs], dx, 0 if legs in ('stand', 'crouch') else dy)
    paint(MOCHI_TAIL[tail])
    paint(MOCHI_BODY[body])
    paint(MOCHI_EARS[ears])
    p = MOCHI_PAWS[paws]
    for q in (p or []):
        paint(q)
    paint(MOCHI_EYES[eyes])
    paint(MOCHI_MOUTH[mouth])
    return px


# --- Clips ------------------------------------------------------------------
def F(ticks, px):
    return (ticks, px)


S, Mo = shard, mochi
SHARD = {
    'idle': [F(6, S()), F(6, S(dy=-1, orb_dy=1)), F(1, S(dy=-1, orb_dy=1, eyes='blink')), F(5, S(dy=-1, orb_dy=1)),
             F(6, S()), F(6, S(dy=-1, orb_dy=1))],
    'look': [F(5, S(eyes='lookL')), F(3, S()), F(5, S(eyes='lookR')), F(1, S(eyes='blink')), F(6, S())],
    'thinking': [F(6, S(eyes='up', orbs='chin')), F(6, S(eyes='up', orbs='chin', dy=-1, orb_dy=1))],
    'typing': [F(2, S(eyes='down', orbs='type1')), F(2, S(eyes='down', orbs='type2')),
               F(2, S(eyes='down', orbs='type1', dy=-1, orb_dy=1)), F(2, S(eyes='down', orbs='type2'))],
    'compacting': [F(3, S(eyes='squint', orbs='up')), F(3, S(body='squash', eyes='squint', orbs='cheer')),
                   F(3, S(eyes='squint', orbs='rest')), F(3, S(body='squash', eyes='squint', orbs='floor'))],
    'happy': [F(2, S(eyes='happy', mouth='smile', orbs='cheer')), F(2, S(eyes='happy', mouth='smile', orbs='up', dy=-1))],
    'error': [F(1, S(eyes='cross', mouth='open', orbs='up', dx=-1)), F(1, S(eyes='cross', mouth='open', orbs='up', dx=1))],
    'sleeping': [F(8, S(body='squash', eyes='blink', orbs='floor')),
                 F(8, S(body='squash', eyes='blink', orbs='hang'))],
    'poke': [F(3, S(body='squash', eyes='squint', orbs='cheer')), F(3, S(eyes='squint')),
             F(5, S(eyes='happy', mouth='smile'))],
    'hop': [F(2, S(body='squash', eyes='happy', orbs='floor')), F(3, S(eyes='happy', mouth='smile', orbs='up')),
            F(2, S(eyes='happy', orbs='cheer'))],
    'tickle': [F(1, S(eyes='happy', mouth='open', orbs='cheer', dx=-1)), F(1, S(eyes='happy', mouth='open', orbs='up', dx=1))],
    'dangle': [F(2, S(eyes='wide', mouth='o', orbs='hang', shadow=False)),
               F(2, S(eyes='wide', mouth='o', orbs='hangL', shadow=False)),
               F(2, S(eyes='wide', mouth='o', orbs='hang', shadow=False)),
               F(2, S(eyes='wide', mouth='o', orbs='hangR', shadow=False))],
    'flat': [F(1, S(body='flat', eyes='flat', orbs='floor'))],
    'salute': [F(9, S(eyes='happy', mouth='smile', orbs='salute'))],
    'wow': [F(10, S(eyes='wide', mouth='open', orbs='cheer'))],
    'gaze': [F(8, S(eyes='up', mouth='smile'))],
    'angry': [F(1, S(eyes='angry', mouth='o', orbs='up', dx=-1)), F(1, S(eyes='angry', mouth='o', orbs='up', dx=1))],
    'worry': [F(4, S(eyes='worry', mouth='o', orbs='hang', dy=1)), F(1, S(eyes='blink', mouth='o', orbs='hang', dy=1)),
              F(4, S(eyes='worry', mouth='o', orbs='hang', dy=1))],
    'yawn': [F(3, S(eyes='blink', orbs='up')), F(4, S(eyes='blink', mouth='open', orbs='up', dy=-1)),
             F(3, S(eyes='blink', mouth='o', orbs='cheer')), F(3, S(eyes='blink'))],
    'stretch': [F(4, S(body='tall', eyes='squint', orbs='up')), F(4, S(body='tall', eyes='happy', orbs='cheer')), F(3, S())],
    'tilt': [F(13, S(eyes='lookR', orbs='chin'))],
}
SHARD['happyHeart'] = SHARD['happy']
SHARD['wake'] = SHARD['stretch']
SHARD['loaf'] = SHARD['sleeping']
SHARD['settle'] = [F(10, S(body='squash', eyes='blink', orbs='rest')), F(10, SHARD['sleeping'][0][1])]

MOCHI = {
    'idle': [F(6, Mo(tail='up')), F(6, Mo(tail='sway')), F(1, Mo(tail='sway', eyes='blink')), F(5, Mo(tail='sway')),
             F(6, Mo(tail='up')), F(3, Mo(tail='sway', ears='twitch')), F(3, Mo(tail='sway'))],
    'look': [F(5, Mo(eyes='lookL', tail='sway')), F(3, Mo(tail='up')), F(5, Mo(eyes='lookR', tail='sway')),
             F(1, Mo(eyes='blink', tail='sway')), F(6, Mo(tail='up'))],
    'loaf': [F(8, Mo(body='loaf', ears='loaf', eyes='shut', mouth='loaf', legs='none', tail='loaf')),
             F(8, Mo(body='loaf', ears='loaf', eyes='shut', mouth='loaf', legs='none', tail='loafTip'))],
    'settle': [F(10, Mo(ears='stand', eyes='blink', legs='crouch', tail='down', dy=1)),
               F(10, Mo(body='loaf', ears='loaf', eyes='shut', mouth='loaf', legs='none', tail='loaf'))],
    'wake': [F(4, Mo(ears='flat', eyes='squint', mouth='o', legs='crouch', tail='up', paws='stretch', dy=1)),
             F(4, Mo(eyes='happy', tail='puff')), F(3, Mo(tail='up'))],
    'poke': [F(3, Mo(ears='flat', eyes='squint', tail='puff')), F(5, Mo(eyes='happy', tail='sway'))],
    'hop': [F(2, Mo(eyes='happy', legs='crouch', tail='puff', dy=1)), F(3, Mo(eyes='happy', paws='up', tail='puff', dy=-1)),
            F(2, Mo(eyes='happy', tail='up'))],
    'tickle': [F(1, Mo(eyes='happy', mouth='o', tail='puff', dx=-1)), F(1, Mo(eyes='happy', mouth='o', tail='sway', dx=1))],
    'dangle': [F(2, Mo(eyes='wide', mouth='o', legs='dangle', tail='hang', dy=-1)),
               F(2, Mo(eyes='wide', mouth='o', legs='dangle', tail='hang', dy=-1, dx=-1)),
               F(2, Mo(eyes='wide', mouth='o', legs='dangle', tail='hang', dy=-1)),
               F(2, Mo(eyes='wide', mouth='o', legs='dangle', tail='hang', dy=-1, dx=1))],
    'flat': [F(1, Mo(body='flat', ears='flatLow', eyes='flat', mouth='none', legs='none', tail='flat'))],
    'happy': [F(2, Mo(eyes='happy', paws='up', tail='puff')), F(2, Mo(eyes='happy', paws='up', tail='puff', dy=-1))],
    'worry': [F(4, Mo(ears='flat', eyes='down', mouth='o', tail='down')),
              F(1, Mo(ears='flat', eyes='blink', mouth='o', tail='down')),
              F(4, Mo(ears='flat', eyes='down', mouth='o', tail='down'))],
    'salute': [F(12, Mo(eyes='happy', paws='salute', tail='up'))],
    'wow': [F(10, Mo(eyes='wide', mouth='o', tail='puff'))],
    'tilt': [F(13, Mo(ears='twitch', eyes='up', tail='sway'))],
    'gaze': [F(8, Mo(eyes='up', tail='up'))],
    'typing': [F(2, Mo(eyes='down', legs='crouch', paws='type1', tail='sway')),
               F(2, Mo(eyes='down', legs='crouch', paws='type2', tail='sway'))],
}
MOCHI['sleeping'] = [(t * 2, p) for t, p in MOCHI['loaf']]
MOCHI['stretch'] = MOCHI['wake']
MOCHI['happyHeart'] = MOCHI['happy']
MOCHI['error'] = MOCHI['worry']
MOCHI['thinking'] = MOCHI['tilt']
MOCHI['compacting'] = MOCHI['loaf']
MOCHI['angry'] = [F(1, Mo(ears='flat', eyes='squint', mouth='o', tail='puff', dx=-1)),
                  F(1, Mo(ears='flat', eyes='squint', mouth='o', tail='puff', dx=1))]
MOCHI['yawn'] = MOCHI['settle']

# Prism's slash-command theater has props this library does not draw: cheer instead.
for name in ('slashPlan', 'slashGoal', 'slashBoost', 'slashTeam', 'slashBrowser', 'slashSchedule',
             'slashGrill', 'slashLearnBulb'):
    SHARD[name] = SHARD['happy']
SHARD['slashCompact'] = SHARD['compacting']
MOCHI['slashCompact'] = MOCHI['happy']
MOCHI['slashLearnBook'] = MOCHI['look']


def rects(px):
    runs = []  # (x, y, w, colorIndex)
    for y in sorted({y for _, y in px}):
        xs = sorted(x for x, yy in px if yy == y)
        start = None
        for x in xs + [None]:
            if start is not None and (x is None or x != prev + 1 or px[(x, y)] != px[(start, y)]):
                runs.append((start, y, prev - start + 1, INDEX[px[(start, y)]]))
                start = None
            if x is not None and start is None:
                start = x
            prev = x
    # Merge identical runs in consecutive rows into taller rects.
    out = []
    open_ = {}
    for x, y, w, c in runs:
        key = (x, w, c)
        r = open_.get(key)
        if r is not None and r[1] + r[3] == y:
            r[3] += 1
        else:
            r = [x, y, w, 1, c]
            out.append(r)
            open_[key] = r
    return [list(r) for r in sorted(out, key=lambda r: (r[1], r[0]))]


def clip(frames):
    fr = [{'ms': t * TICK, 'rects': rects(p)} for t, p in frames]
    return {'ms': sum(f['ms'] for f in fr), 'frames': fr}


def build(table):
    return {name: clip(frames) for name, frames in table.items()}


clips = {'clawd': build(SHARD), 'cat': build(MOCHI)}
for who, table in clips.items():
    for name, c in table.items():
        for f in c['frames']:
            for x, y, w, h, _ in f['rects']:
                assert -3 <= y and y + h <= 10 and -1 <= x and x + w <= 17, (who, name, x, y, w, h)

dark = [COLORS[k][0] for k in KEYS]
light = [COLORS[k][1] for k in KEYS]
lines = [
    '// SPDX-License-Identifier: GPL-3.0-only',
    '// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)',
    '// Copyright (C) 2026 RMvdesi (the PixelClip format and clip names of Prism\'s companion stage)',
    '// Modified 2026-12-05: generated by tools/build_clean_pixels.py. Facet\'s own companions,',
    '// Shard (a prism crystal, in the clawd slot) and Mochi (a purple cat, in the cat slot), drawn',
    '// fresh: no Clawd pixels and nothing traced from Prism\'s art. Do not edit by hand.',
    '',
    '/** Shard takes the stage\'s clawd slot, Mochi the cat slot. */',
    "export const CLEAN_NAMES = { clawd: 'Shard', cat: 'Mochi' }",
    f'export const PIXEL_PALETTE = {json.dumps(dark)}',
    f'export const PIXEL_PALETTE_LIGHT = {json.dumps(light)}',
    'export const PIXEL_PALETTES = { dark: PIXEL_PALETTE, light: PIXEL_PALETTE_LIGHT }',
    f'export const PIXEL_CLIPS = {json.dumps(clips, separators=(",", ":"))}',
    '',
]
open(OUT, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
for who, table in clips.items():
    print(who, ' '.join(f'{k}:{len(v["frames"])}' for k, v in table.items()))
