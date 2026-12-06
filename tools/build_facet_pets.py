# SPDX-License-Identifier: GPL-3.0-only
# Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
# Copyright (C) 2026 RMvdesi (the PixelClip format and clip names of Prism's companion stage)
# Modified 2026-12-06: original Shard, retained Facet Mochi, and original theater props.
# Modified 2026-12-06: the companions are named Claude蟹 and Gemini猫.
# Modified 2026-12-06: Gemini猫 breathes and sleeps with its feet and belly on the floor;
# Claude蟹 types squatting, full body on short legs.
# Modified 2026-12-06: Claude蟹 thinks holding still; each companion has Prism's pressed pose for
# when the other stands on it.
# Modified 2026-12-06: legs of two pixels (squats keep one), the whole drawing a pixel lower so
# the feet still meet the floor at y=10. As Prism, they face front; only a look to one side turns
# them, the side away from the look in shade.
# Modified 2026-12-06: Claude蟹 works as Prism's write: squatting, each beat turning to the paper
# on his right and back, the writing hand and the pen with him.
# Modified 2026-12-06: both sleep holding still, facing front; only the Zs above them move.
# Modified 2026-12-06: Shard at 60 fps: frames in layers with sub-pixel offsets, and in-between
# frames for breathing, blinks, squash and stretch, shakes, the dangle's swing and landings.
# Run: python -I tools/build_facet_pets.py hooks/clean-pixels.js
import json
import math
import sys

OUT = sys.argv[1]
TICK = 100  # ms per tick; a tick may be fractional
F60 = 1 / 6  # one frame at 60 fps, in ticks

# Palette keys -> (dark scheme, light scheme). Light variants are deeper so the sprites
# keep their edges over pale glass.
COLORS = {
    # Shard
    'A': ('#d97757', '#c96342'),  # flat terracotta body
    'B': ('#d96b91', '#ad4366'),  # existing prop accent
    'C': ('#bf684c', '#ad4f32'),  # shaded side and impact pose
    'D': ('#a65b87', '#582343'),  # existing prop accent
    'W': ('#ffffff', '#ffffff'),  # prop highlights
    'e': ('#141413', '#141413'),  # Shard's eyes
    # Mochi (flat lavender blocky style matching Clawd, with 3x3 Gemini spark clip)
    'M': ('#9d8ae0', '#8670d2'),  # fur
    'S': ('#7660c4', '#5a43a6'),  # tail tip, turned shade & flat pose
    'L': ('#cbbff4', '#b3a3ee'),  # kept for palette compatibility
    'Q': ('#e6defb', '#f3efff'),  # kept for palette compatibility
    'o': ('#141413', '#141413'),  # Mochi's eyes (same ink as Clawd)
    'p': ('#ef9aa6', '#e07888'),  # blush / prop pink
    'J': ('#ea4335', '#dc2626'),  # Gemini star top (red)
    'Y': ('#fbbc04', '#d99306'),  # Gemini star left (yellow)
    'G': ('#34a853', '#1f9d4c'),  # Gemini star bottom (green)
    'U': ('#4285f4', '#2563eb'),  # Gemini star right (blue)
    # Props
    'k': ('#333756', '#202747'),  # ink
    'g': ('#ffd276', '#b8721d'),  # gold
    'b': ('#479fc9', '#216186'),  # blueprint blue
    'l': ('#abecff', '#5897b8'),  # ice
    'r': ('#ff9773', '#bd482c'),  # coral
    'R': ('#e75461', '#a82b48'),  # red
    # shared
    'h': ('#14141326', '#14141333'),  # floor shadow
}
KEYS = list(COLORS)
INDEX = {k: i for i, k in enumerate(KEYS)}


def part(ox, oy, *rows):
    return (ox, oy, rows)


# --- Shard ------------------------------------------------------------------
# The approved pose occupies x=-1..16 and y=-2..9. Its feet stay anchored to y=10.
def block(x, y, width, height, color='A'):
    return part(x, y, *([color * width] * height))


SHARD_BODY = {
    'stand': block(1, -2, 14, 9),
    'squash': block(1, 1, 14, 6),
    'tall': block(1, -3, 14, 10),
    # In-betweens of the squash: 'crouch' just above it, 'dip' just below standing.
    'crouch': block(1, 0, 14, 7),
    'dip': block(1, -1, 14, 8),
    'sleep': block(1, 5, 14, 4),
    # A squat: the standing body, full height, lowered two pixels onto short legs.
    'kneel': block(1, -1, 14, 9),
    # Pressed under a rider, as Prism's squash: the top at y=2, where the rider's feet rest.
    'pressed': block(1, 1, 14, 7),
    'flat': block(1, 7, 14, 2, 'C'),
    'turn': block(4, -1, 8, 8),
}
# Shard expresses with eyes and body poses. Eye height is relative to the body.
SHARD_FACE = {
    'open': part(3, 3, 'e........e', 'e........e'),
    'left': part(2, 3, 'e........e', 'e........e'),
    'right': part(4, 3, 'e........e', 'e........e'),
    'up': part(3, 2, 'e........e', 'e........e'),
    'down': part(3, 3, 'ee......ee'),
    'blink': part(3, 4, 'ee......ee'),
    'half': part(3, 4, 'e........e'),  # the lids half down, between open and blink
    # Squeezed shut under a weight, > <, as Prism's squint a pixel lower.
    'pressed': part(3, 2, 'e........e', '.e......e.', 'e........e'),
    'pressedBlink': part(3, 3, 'ee......ee'),
    'sleep': part(3, 1, 'ee......ee'),
    'happy': part(2, 2, '.e........e.', 'e.e......e.e'),
    'wide': part(2, 2, 'ee........ee', 'ee........ee'),
    'squint': part(3, 2, 'e........e', '.e......e.'),
    'angry': part(3, 2, 'e........e', 'ee......ee', '.e......e.'),
    'worry': part(3, 2, '.e......e.', 'ee......ee'),
    'yawn': part(3, 2, 'e........e', '.e......e.', 'ee......ee'),
    'flat': part(3, 0, 'ee......ee'),
    'turn': part(9, 2, 'e', 'e'),
}
SHARD_HANDS = {
    'rest': [block(-1, 2, 2, 2), block(15, 2, 2, 2)],
    'up': [part(-1, -2, 'AA.', 'AAA', '.AA', '.AA'), part(14, -2, '.AA', 'AAA', 'AA.', 'AA.')],
    'cheer': [part(-1, -1, 'AA.', 'AAA', '.AA', '.AA'), part(14, -1, '.AA', 'AAA', 'AA.', 'AA.')],
    'chin': [block(-1, 2, 2, 2), part(14, 3, 'AA.', 'AAA', '.AA')],
    'tuck': [block(0, 4, 2, 2), block(14, 4, 2, 2)],
    'salute': [block(-1, 2, 2, 2), part(14, -2, '.AA', '.AA', 'AAA', 'AA.')],
    'write': [block(0, 5, 2, 2), part(13, 5, 'AA.', 'AAA')],
    'reach': [block(0, 4, 2, 2), block(14, 4, 3, 2)],
    'hang': [part(0, -3, 'AA.', 'AAA', '.AA'), part(13, -3, '.AA', 'AAA', 'AA.')],
    'flat': [block(-1, 8, 3, 1, 'C'), block(14, 8, 3, 1, 'C')],
    'turn': [block(2, 2, 2, 2, 'C'), block(12, 1, 2, 3)],
    'none': [],
}
SHARD_FEET = {
    'rest': part(2, 7, 'A..A....A..A', 'A..A....A..A', 'A..A....A..A'),
    'left': part(2, 7, 'A..A....A..A', 'A..A....A..A', 'A..A.....AA.'),
    'right': part(2, 7, 'A..A....A..A', 'A..A....A..A', '.AA.....A..A'),
    'kick': part(2, 7, 'A..A....A..A', 'AA.A....A.AA'),
    'kneel': part(2, 8, 'A..A....A..A'),
    'hangL': part(2, 7, 'A..A....A..A', 'A..A....AA.A', 'AA.A.......A', '...A........'),
    'hangR': part(2, 7, 'A..A....A..A', 'A.AA....A..A', 'A.......A.AA', '........A...'),
    'hang': part(2, 7, 'A..A....A..A', 'A..A....A..A', 'A..A....A..A', 'A..........A'),
    'hangBack': part(2, 7, 'A..A....A..A', 'A..A....A..A', '...A....A...', '...A....A...'),
    'turn': part(4, 7, 'C.A.A..A', 'C.A.A..A', 'C.A.A..A'),
    'none': None,
}


def paint(px, layer, dx=0, dy=0):
    if layer is None:
        return
    x, y, rows = layer
    for ry, row in enumerate(rows):
        for rx, color in enumerate(row):
            if color != '.':
                px[x + rx + dx, y + ry + dy] = color


class Layered(list):
    """A frame drawn as layers, each (pixels, ox, oy): a layer may sit off the grid by a fraction."""


def mirror(px):
    if isinstance(px, Layered):
        return Layered((mirror(layer), -ox, oy) for layer, ox, oy in px)
    return {(15 - x, y): color for (x, y), color in px.items()}


def flatten(frame):
    """A layered frame on whole pixels as one pixel map."""
    if not isinstance(frame, Layered):
        return frame
    px = {}
    for layer, ox, oy in frame:
        assert ox == int(ox) and oy == int(oy), 'flatten takes whole-pixel offsets'
        for (x, y), color in layer.items():
            px[x + int(ox), y + int(oy)] = color
    return px


def two_pixel_legs(stance):
    """Legs a pixel shorter: a three-row stance drops its middle row (the step stays in the last)."""
    if stance is None or len(stance[2]) < 3:
        return stance
    x, y, rows = stance
    return (x, y, (rows[0],) + tuple(rows[2:]))


# Everything is drawn with its floor at y=9 and lowered a pixel on the way out, so the legs, a
# pixel shorter than they were drawn, still end on the floor at y=10.
LOWER = 1

# Faces and eyes that look to one side, and which: they turn the body, as Prism's turnL and turnR.
LOOK_SIDE = {'left': -1, 'right': 1, 'lookL': -1, 'lookR': 1}


def shard(body='stand', face='open', hands='rest', feet='rest', dx=0, dy=0, shadow=True, turned=0):
    """Shard as three layers: the floor shadow, the feet, and body, hands and face.

    `dx` moves all of him; `dy` moves the body alone, the feet planted: on a dip it sinks into
    them, on a rise the legs reach a pixel up under it, hidden behind the body until it lifts,
    so no gap opens. Both may be fractions of a pixel.
    """
    ground, legs, top = {}, {}, {}
    if shadow:
        paint(ground, block(-1, 8, 18, 1, 'h') if body == 'flat' else block(2, 8, 12, 1, 'h'))
    shell = SHARD_BODY[body]
    stance = two_pixel_legs(SHARD_FEET[feet])
    if stance is not None:
        # The legs' top row once more, a pixel higher, behind the body's bottom edge.
        paint(legs, part(stance[0], stance[1] - 1, stance[2][0]))
    paint(legs, stance)
    if body == 'sleep':
        # The belly's bottom row stays on the floor while the back rises with each breath.
        paint(legs, block(1, 8, 14, 1))
    paint(top, shell)
    if body == 'turn':
        paint(top, block(4, -1, 2, 8, 'C'))
    elif body != 'flat' and (turned or face in LOOK_SIDE):
        # Turned (or looking) to one side: the side away from it in shade, as Prism's turnL and turnR.
        side = turned or LOOK_SIDE[face]
        edge = shell[0] if side > 0 else shell[0] + len(shell[2][0]) - 1
        paint(top, block(edge, shell[1], 1, len(shell[2]), 'C'))
    for layer in SHARD_HANDS[hands]:
        paint(top, layer)
    paint(top, SHARD_FACE[face], 0, shell[1])
    assert dy >= -1, 'a rise past a pixel would open a gap above the legs'
    return Layered([(ground, dx, 0), (legs, dx, 0), (top, dx, dy)])


def shifted(layer, dx=0, dy=0):
    x, y, rows = layer
    return x + dx, y + dy, rows


def with_props(actor, *props, behind=()):
    back, front = {}, {}
    for prop in behind:
        paint(back, prop)
    for prop in props:
        paint(front, prop)
    if isinstance(actor, Layered):
        return Layered([(back, 0, 0), *actor, (front, 0, 0)])
    px = dict(back)
    px.update(actor)
    px.update(front)
    return px


# The typing desk and each slash-command scene use independent pixel drawings.
PAPER = part(6, 6, '.kWWWWk.', 'kWgWgWgk', 'kkkkkkkk')
PEN = (part(11, 4, '...g', '..gk', '.gk.', 'k...'), part(11, 5, '..gW', '.gk.', 'k...'))
CLOUD = (
    part(10, 1, '...kk.....', '..kWWkk...', '.kWWWWWkk.', 'kWWWhWWWWk', 'kWhWWWhWWk', '.kkkkkkkk.'),
    part(12, 3, '..kk...', '.kWWkk.', 'kWhWWWk', '.kkkkk.'),
    part(13, 5, 'kkkk', 'kWgk', 'kgBk', 'kkkk'),
    part(13, 4, '.W..', 'WkkW', 'kggk', 'kgWk', '.kk.'),
)
BLUEPRINT_ROLL = part(12, 4, '.Wlkk', 'lbbbk', 'lbbbk', '.kWlk')
BLUEPRINT = part(10, 3, '.kkkkW.', 'kblbblk', 'kbllbbk', 'klblblk', 'kbllllk', '.kkkkk.')
HEADBAND = part(1, -1, 'rrrrrrggrrrrrr', 'rRrrrrggrrrrRr')
FLAME = (
    part(2, -5, '........r...', '.....r..R.r.', '..r..Rg.Rgr.', '..Rg.RggggR.', '.rggggggggRr', 'rRggRggggggR'),
    part(2, -5, '...r........', '.r.R..r.....', '.rgR.gR..r..', '.RggggR.gR..', 'rRggggggggr.', 'RggggggRggRr'),
)
GOGGLES = part(1, -1, '.kkkk....kkkk.', 'kklBkkkkkkWBkk', '.kBBk....kBBk.', '..kk......kk..')
ICE = (part(15, 0, '..l..', '.lBl.', 'lBWBk', '.lBk.', '..k..'),
       part(15, 0, '.l.l.', 'lBlWk', '.lBk.', 'lBlk.', '.k.k.'))
FLAG = (part(12, -3, '..krrrr', '..krggr', '..krgr.', '..krr..', '..k....', '..k....', '.kk....'),
        part(12, -3, '..k....', '..krr..', '..krgr.', '..krggr', '..krrrr', '..k....', '.kk....'))
SHADES = part(1, 0, 'kkkkkkkkkkkkkk', '.kDkk....kkDk.', '..kk......kk..')
SURFBOARD = part(0, 8, '.kkkgggggggkkkk.', 'kkkkrrrrrrrkkkkk', '..kkkkkkkkkkkk..')
WAVE = (part(-2, 6, '.l......', 'lBl.....', '.kll...l', '...kllkk', '....kk..'),
        part(12, 6, '....ll.', '...lWBl', 'l.llBk.', 'kkllk..', '.kk....'))
WATCH = part(10, 5, '..g..', '.kWk.', 'kgkWk', '.kgk.', '..k..')
HOURGLASS = (part(15, 2, 'kkkkk', '.Wgg.', '..g..', '.W.W.', 'kkkkk'),
             part(15, 2, 'kkkkk', '.W.W.', '..g..', '.Wgg.', 'kkkkk'))
SPOT = part(5, -8, '.kkk..', 'kgggk.', '.kkk..', '..g...', '.g.g..', 'g...g.')
MIC = part(11, 3, '..kk.', '.kLkk', '..kk.', '.k...', 'k....')
BULB = (part(6, -7, '.kk.', 'kLQk', 'kQLk', '.kk.', '.DD.'),
        part(4, -8, 'g.....g.', '...gg...', '..gWWg..', 'g.gWgg.g', '...gg...', '...kk...'))
BOOK = (part(4, 5, '.kWk.kWk.', 'kWWkkWWkk', 'kWgkkgWkk', '.kkkkkkk.'),
        part(4, 4, '...kW....', '...WWk...', '.kWgkWWk.', 'kWWkkgWkk', '.kkkkkkk.'))


def surf_frame(direction):
    actor = flatten(shard(face='right' if direction > 0 else 'left', dx=direction, shadow=False))
    rider = with_props(actor, shifted(SHADES, dx=direction), SURFBOARD)
    leaning = {(x, y - int((x - 8) * direction < -3)): color for (x, y), color in rider.items()}
    return with_props(leaning, WAVE[int(direction > 0)])


def compact_frames(ready, push, cheer, cloud_y=0):
    cloud_big, cloud_mid, cube, cube_glow = (shifted(prop, dy=cloud_y) for prop in CLOUD)
    # Sixteen ticks of work, then hold the finished pose for twelve.
    yield from ((1, with_props(push[i % 2], cloud_big)) for i in range(6))
    yield from ((1, with_props(push[i % 2], cloud_mid)) for i in range(6))
    cubes = (cube, cube_glow)
    yield from ((1, with_props(ready, cubes[i % 2])) for i in range(4))
    yield 12, with_props(cheer, cube_glow)


# --- Mochi ------------------------------------------------------------------
# Blocky flat purple cat matching Clawd's geometry (12x7 torso at y=0..6, 3px legs to y=10) + 3x3 Gemini spark clip.
MOCHI_BODY = {
    'stand': block(2, 0, 12, 7, 'M'),
    'dip': block(2, 1, 12, 6, 'M'),
    'crouch': block(2, 2, 12, 5, 'M'),
    'squash': block(2, 3, 12, 4, 'M'),
    'tall': block(2, -1, 12, 8, 'M'),
    'loaf': block(1, 4, 14, 5, 'M'),
    # Pressed under a rider, as Prism's squash: the top at y=2, where the rider's feet rest.
    'pressed': block(1, 1, 14, 7, 'M'),
    'flat': block(1, 7, 14, 2, 'S'),
    'turn': block(4, 0, 8, 7, 'M'),
}
# Ears, eyes and the Gemini star clip sit relative to body top (shell[1]).
MOCHI_EARS = {
    'stand': part(2, -2, 'M..........M', 'MM........MM'),
    'twitchL': part(2, -2, '...........M', 'MM........MM'),
    'twitchR': part(2, -2, 'M...........', 'MM........MM'),
    'airplane': part(0, 0, 'MM............MM'),
    'loaf': part(2, -2, 'M..........M', 'MM........MM'),
    'flatLow': part(0, 0, 'S..............S'),
    'turn': part(4, -2, 'S......M', 'SS....MM'),
}
MOCHI_STAR = {
    'default': part(12, -1, '.J.', 'YWU', '.G.'),
    'turn': part(10, -1, '.J.', 'YWU', '.G.'),
}
MOCHI_EYES = {
    'open': part(4, 2, 'o......o', 'o......o'),
    'lookL': part(3, 2, 'o......o', 'o......o'),
    'lookR': part(5, 2, 'o......o', 'o......o'),
    'up': part(4, 1, 'o......o', 'o......o'),
    'down': part(4, 3, 'oo....oo'),
    'half': part(4, 3, 'o......o'),
    'blink': part(4, 3, 'oo....oo'),
    'shut': part(4, 2, 'oo....oo'),
    'happy': part(3, 2, '.o......o.', 'o.o....o.o'),
    'wide': part(3, 2, 'oo......oo', 'oo......oo'),
    'squint': part(4, 2, 'o......o', '.o....o.'),
    'angry': part(4, 2, 'o......o', 'oo....oo'),
    'worry': part(4, 2, '.o....o.', 'oo....oo'),
    'yawn': part(4, 1, 'o......o', '.o....o.', '..oo.oo.'),
    'flat': part(4, 0, 'oo....oo'),
    'turn': part(9, 2, 'o', 'o'),
}
MOCHI_LEGS = {
    'stand': part(3, 7, 'M.M....M.M', 'M.M....M.M', 'M.M....M.M'),
    'left': part(3, 7, 'M.M....M.M', 'M.M....M.M', 'M.M.....MM'),
    'right': part(3, 7, 'M.M....M.M', 'M.M....M.M', '.MM....M.M'),
    'kick': part(3, 7, 'M.M....M.M', 'MM.M..M.MM'),
    'crouch': part(3, 7, 'M.M....M.M', 'M.M....M.M'),
    'kneel': part(3, 8, 'M.M....M.M'),
    'hangL': part(3, 7, 'M.M....M.M', 'M.M...MM.M', 'MM.M.....M'),
    'hangR': part(3, 7, 'M.M....M.M', 'M.MM...M.M', 'M.....M.MM'),
    'hang': part(3, 7, 'M.M....M.M', 'M.M....M.M', 'M.M....M.M', 'M........M'),
    'hangBack': part(3, 7, 'M.M....M.M', 'M.M....M.M', '..M....M..', '..M....M..'),
    'turn': part(5, 7, 'S.M..M', 'S.M..M', 'S.M..M'),
    'none': None,
}
MOCHI_TAIL = {
    'up': part(14, 2, '.S', '.M', '.M', 'MM'),
    'sway': part(14, 2, '..S', '..M', '.M.', 'MM.'),
    'puff': part(14, 1, '.S', 'SM', 'MM', 'MM', 'M.'),
    'down': part(14, 5, 'MM', '.M', '.S'),
    'loaf': part(15, 5, 'S', 'M', 'M', 'M'),
    'loafTip': part(15, 4, 'S', 'M', 'M', 'M'),
    'flat': part(15, 7, 'S', 'M'),
    'hang': part(14, 6, 'MM', '.M', '.S'),
    'turn': part(12, 2, '.S', '.M', '.M', 'MM'),
}
MOCHI_PAWS = {
    'none': (),
    'up': (block(0, 2, 2, 2, 'M'), block(14, 2, 2, 2, 'M')),
    'cheer': (part(0, 1, 'M.', 'MM', '.M'), part(14, 1, '.M', 'MM', 'M.')),
    'salute': (part(14, 1, '.M', 'MM', 'M.'),),
    'type1': (block(3, 6, 2, 2, 'S'), block(11, 5, 2, 2, 'S')),
    'type2': (block(3, 5, 2, 2, 'S'), block(11, 6, 2, 2, 'S')),
    'stretch': (block(0, 7, 2, 2, 'M'), block(14, 7, 2, 2, 'M')),
}


def mochi(body='stand', ears='stand', eyes='open', legs='stand', tail='up', paws='none',
          dx=0, dy=0, shadow=True):
    """Mochi as three layers matching Clawd's 60fps architecture: ground shadow, legs, and body/star.

    The feet (or a loaf's belly) stay planted: `dy` moves the body alone, sinking into the legs or
    rising up to a pixel off them, with the legs' top row repeated a pixel higher behind the body
    so no gap opens.
    """
    ground, foot, top = {}, {}, {}
    if shadow:
        paint(ground, block(1, 8, 14, 1, 'h') if body in ('loaf', 'flat') else block(2, 8, 12, 1, 'h'))
    shell = MOCHI_BODY[body]
    stance = two_pixel_legs(MOCHI_LEGS[legs])
    if stance is not None:
        paint(foot, part(stance[0], stance[1] - 1, stance[2][0]))
    paint(foot, stance)
    if body == 'loaf':
        # The belly's bottom row stays on the floor while the back rises with each breath.
        paint(foot, block(1, 8, 14, 1, 'M'))
    paint(top, MOCHI_TAIL[tail])
    paint(top, shell)
    if body == 'turn':
        paint(top, block(4, 0, 2, 7, 'S'))
    paint(top, MOCHI_EARS[ears], 0, shell[1])
    if body not in ('turn', 'flat') and eyes in LOOK_SIDE:
        # Looking to one side turns her: the side away from the look, ear and all, in shade.
        edge = shell[0] if LOOK_SIDE[eyes] > 0 else shell[0] + len(shell[2][0]) - 1
        for (x, y), color in list(top.items()):
            if x == edge and color == 'M':
                top[x, y] = 'S'
    for paw in MOCHI_PAWS[paws]:
        paint(top, paw)
    # Keep eyes inside the shorter squash body without shifting blink/down below bottom edge.
    eye_dy = shell[1] - (1 if body == 'squash' and eyes not in ('blink', 'down', 'shut', 'half', 'flat') else 0)
    paint(top, MOCHI_EYES[eyes], 0, eye_dy)
    paint(top, MOCHI_STAR['turn' if body == 'turn' else 'default'], 0, shell[1])
    assert dy >= -1, 'a rise past a pixel would open a gap above the legs'
    return Layered([(ground, dx, 0), (foot, dx, 0), (top, dx, dy)])


# --- Clips ------------------------------------------------------------------
S, Mo = shard, mochi
SHARD_COMPACT = list(compact_frames(
    S(face='wide', hands='reach'),
    [S('squash', 'squint', 'reach'), S('squash', 'down', 'write')],
    S(face='happy', hands='cheer'),
    cloud_y=2,
))
def eased(a, b, steps):
    """`steps` values from a to b, a left out and b kept, on a smoothstep."""
    return [a + (b - a) * (t * t * (3 - 2 * t)) for t in (i / steps for i in range(1, steps + 1))]


def blink(face_after='open', dy=0, **pose):
    """Lids down and up again in four 60 fps steps, the body dipping a pixel and back."""
    return [(2 * F60, S(face='half', dy=dy + 0.5, **pose)), (4 * F60, S(face='blink', dy=dy + 1, **pose)),
            (2 * F60, S(face='half', dy=dy + 0.5, **pose)), (F60, S(face=face_after, dy=dy + 0.25, **pose))]


def breathe(ticks, rise=0.5, move=3, steps=9, **pose):
    """`ticks` of breathing: the body rises `rise` pixels over `move` ticks, holds, and settles."""
    up = eased(0, -rise, steps)
    down = eased(-rise, 0, steps)
    hold = (ticks - 2 * move) / 2
    return ([(move / steps, S(dy=v, **pose)) for v in up] + [(hold, S(dy=-rise, **pose))]
            + [(move / steps, S(dy=v, **pose)) for v in down] + [(hold, S(**pose))])


def shake(cycles, face_a, face_b, hands, feet_a, feet_b, dy=0, cycle_ticks=2):
    """A side-to-side shake on a sine, six frames a cycle: squash at the left, stand at the right."""
    frames = []
    beats = [(-1, 'squash', face_a, feet_a), (-0.5, 'crouch', face_a, 'rest'), (0.5, 'dip', face_b, 'rest'),
             (1, 'stand', face_b, feet_b), (0.5, 'dip', face_b, 'rest'), (-0.5, 'crouch', face_a, 'rest')]
    for _ in range(cycles):
        for dx, body, face, feet in beats:
            frames.append((cycle_ticks / len(beats), S(body, face, hands, feet, dx=dx, dy=dy)))
    return frames


def swing(ticks, steps=12):
    """The dangle as a pendulum: dx on a cosine, the feet trailing the way he swings."""
    frames = []
    for k in range(steps):
        phase = 2 * math.pi * k / steps
        dx = -math.cos(phase)
        going_right = math.sin(phase) > 0
        feet = 'hangL' if dx < -0.6 else 'hangR' if dx > 0.6 else 'hang' if going_right else 'hangBack'
        frames.append((ticks / steps, S(face='wide', hands='hang', feet=feet, dx=round(dx * 4) / 4, shadow=False)))
    return frames


def squash_to_stand(face, hands_low='tuck', hands_high='rest'):
    """Squash, crouch, dip, a frame each: the in-betweens of rising from a squash."""
    return [(F60 * 2, S('crouch', face, hands_low)), (F60 * 2, S('dip', face, hands_high))]


def stand_to_squash(face, hands='tuck'):
    return [(F60 * 2, S('dip', face, hands)), (F60 * 2, S('crouch', face, hands))]


def typing_frames():
    frames = []
    # Prism's write: each beat he turns to the paper on his right (turnR) and back to the front,
    # the writing hand and the pen with him; the stroke presses the body a quarter pixel down.
    for _ in range(8):
        frames.append((1, with_props(S('kneel', 'open', 'tuck', 'kneel'), PAPER, PEN[0])))
        frames.append((1, with_props(S('kneel', 'open', 'write', 'kneel', dy=0.25, turned=1), PAPER, PEN[1])))
    return frames


def sleep_frames():
    # Asleep, facing front and holding still: only the Zs above him move.
    return [(16, S('sleep', 'sleep', 'none', 'none'))]


def think_frames():
    nod = eased(0, 1, 6)
    back = eased(1, 0, 6)
    pose = dict(face='up', hands='chin')
    # Claude蟹 thinks holding still: one pose for the whole clip, the question mark above it.
    return [(12, S(**pose))]


SHARD = {
    'idle': breathe(17, rise=0.75) + blink() + [(7 - 9 * F60, S())],
    'look': ([(F60 * 2, S(face='open')), (5 - F60 * 2, S(face='left'))] + blink('right')
             + [(6.5 - F60 * 2, S(face='right')), (F60 * 2, S(face='squint'))]
             + [(F60 * 2, S(face='squint', hands='reach')), (7 - F60 * 2, S(face='squint', hands='chin'))]),
    'thinking': think_frames(),
    'typing': typing_frames(),
    'compacting': SHARD_COMPACT,
    'sleeping': sleep_frames(),
    'angry': shake(4, 'angry', 'angry', 'tuck', 'left', 'right'),
    'happy': ([(1.5, S('squash', 'happy', 'tuck'))] + squash_to_stand('happy', 'tuck', 'up')
              + [(F60 * 2, S('stand', 'happy', 'up', dy=-0.5)), (3.5 - F60 * 2, S(face='happy', hands='cheer')),
                 (1.5 + F60, S(face='happy', hands='up'))] + stand_to_squash('happy')),
    'happyHeart': ([(1.5, S('squash', 'happy', 'tuck'))] + squash_to_stand('happy', 'tuck', 'cheer')
                   + [(3 - F60 * 4, S(face='happy', hands='cheer')), (F60 * 2, S('stand', 'happy', 'up', dy=-0.5)),
                      (3 - F60 * 2, S('tall', 'happy', 'up')), (F60 * 2, S('dip', 'happy', 'cheer')),
                      (1.5, S(face='happy', hands='cheer'))] + stand_to_squash('happy')),
    'error': shake(4, 'worry', 'blink', 'tuck', 'kick', 'kick', dy=1),
    'worry': ([(6, S('squash', 'worry', 'tuck'))]
              + [(F60 * 2, S('squash', 'half', 'tuck')), (F60 * 4, S('squash', 'blink', 'tuck')),
                 (F60 * 2, S('squash', 'half', 'tuck'))]
              + [(F60 * 2, S('squash', 'worry', 'tuck', dy=v)) for v in eased(0, 1, 3)]
              + [(5 + 4 * F60, S('squash', 'worry', 'tuck', dy=1))]
              + [(F60 * 2, S('squash', 'worry', 'tuck', dy=v)) for v in eased(1, 0, 3)]),
    'poke': ([(2, S('squash', 'squint', 'tuck'))] + squash_to_stand('squint', 'tuck', 'chin')
             + [(2 - F60 * 4, S(face='squint', hands='chin')), (F60 * 2, S(face='happy', hands='reach')),
                (5 - F60 * 2, S(face='happy', hands='up')), (F60 * 2, S('stand', 'happy', 'cheer', dy=-0.5)),
                (7 - F60 * 2, S(face='happy', hands='cheer'))]),
    'hop': ([(F60 * 2, S('crouch', 'happy', 'tuck')), (2 - F60 * 2, S('turn', 'turn', 'turn', 'turn')),
             (1, S(face='happy', hands='up')), (2, mirror(S('turn', 'turn', 'turn', 'turn'))),
             (F60 * 2, S('dip', 'happy', 'tuck')), (2 - F60 * 6, S('squash', 'happy', 'tuck'))]
            + squash_to_stand('happy') + [(9, S(face='happy'))]),
    'tickle': [(0.5, S(face='happy', hands='cheer' if (j // 2) % 2 else 'up',
                       feet=('left', 'right', 'kick')[(j // 2) % 3], dy=0.25 if j % 2 else 0))
               for j in range(32)],
    'dangle': swing(8),
    'flat': [(1, S('flat', 'flat', 'flat', 'none'))],
    'salute': [(F60 * 2, S(face='happy', hands='chin')), (F60 * 2, S(face='happy', hands='cheer')),
               (9 - F60 * 4, S(face='happy', hands='salute'))],
    'wow': [(F60 * 2, S('squash', 'wide', 'tuck')), (F60 * 2, S('crouch', 'wide', 'tuck')),
            (F60 * 2, S('stand', 'wide', 'up')), (F60 * 3, S('stand', 'wide', 'up', dy=-0.5)),
            (F60 * 3, S('stand', 'wide', 'up', dy=-1)), (10 - F60 * 12, S('tall', 'wide', 'up'))],
    'gaze': [(4 - F60 * 2, S(face='up', hands='chin')), (F60 * 2, S(face='open', hands='reach')),
             (4, S(face='right', hands='reach'))],
    'yawn': ([(2 - F60 * 2, S(face='squint')), (F60 * 2, S(face='half', hands='chin')),
              (2 - F60 * 2, S(face='blink', hands='chin')), (F60 * 2, S(face='yawn', hands='up', dy=-0.5)),
              (5 - F60 * 2, S('tall', 'yawn', 'up')), (F60 * 2, S(face='blink', hands='up', dy=-0.5)),
              (4, S(face='blink', hands='cheer'))]),
    'stretch': ([(F60 * 2, S('dip', 'blink', 'tuck')), (F60 * 2, S(face='blink', hands='up')),
                 (4 - F60 * 4, S('tall', 'blink', 'up')), (4, S('tall', 'happy', 'cheer')),
                 (F60 * 2, S(face='happy', hands='cheer', dy=-0.5)), (3 - F60 * 2, S(face='happy'))]),
    'slashPlan': [(3, with_props(S(face='right', hands='reach'), BLUEPRINT_ROLL)),
                  (3, with_props(S(face='right', hands='reach'), BLUEPRINT)),
                  (6, with_props(S(face='down', hands='write'), BLUEPRINT)),
                  (4, with_props(S(face='blink', hands='write', dy=1), BLUEPRINT)),
                  (10, with_props(S(face='happy', hands='salute'), BLUEPRINT))],
    'slashGoal': [(2, with_props(S('squash', 'angry', 'tuck'), shifted(HEADBAND, dy=3), behind=(FLAME[i % 2],)))
                  for i in range(4)] +
                 [(2, with_props(S(face='happy', hands='up'), HEADBAND, behind=(FLAME[i % 2],)))
                  for i in range(9)],
    'slashBoost': [(2, with_props(S(face='wide', hands='up' if i % 2 else 'cheer'), GOGGLES, ICE[i % 2]))
                   for i in range(13)],
    'slashTeam': [(2, with_props(S(face='happy', hands='salute' if i % 2 else 'up'), FLAG[i % 2]))
                  for i in range(14)],
    'slashBrowser': [(2, surf_frame(1 if i % 2 else -1)) for i in range(13)],
    'slashCompact': SHARD_COMPACT,
    'slashSchedule': [(2, with_props(S(face='happy' if 4 <= i < 8 else 'down', hands='reach', dy=i % 2),
                                    WATCH, HOURGLASS[i % 2])) for i in range(13)],
    'slashGrill': [(6, with_props(S(face='squint', hands='reach'), SPOT, MIC)),
                   (6, with_props(S(face='left', hands='chin'), SPOT, MIC)),
                   (6, with_props(S(face='squint', hands='reach', dy=1), SPOT, MIC)),
                   (8, with_props(S(face='right', hands='reach'), SPOT, MIC))],
    'slashLearnBulb': [(9, with_props(S(face='worry', hands='chin'), BULB[0])),
                       (9, with_props(S(face='happy', hands='up'), BULB[1])),
                       (8, with_props(S(face='happy', hands='cheer'), BULB[1]))],
}
SHARD['tilt'] = SHARD['thinking']
# Pressed under the cat: holding the weight, eyes squeezed, a strain now and then.
_P = dict(body='pressed', face='pressed', hands='tuck', feet='kneel')
SHARD['pressed'] = ([(9, S(**_P)), (F60 * 2, S(dy=0.25, **_P))]
                    + [(F60 * 4, S(**{**_P, 'face': 'pressedBlink'}, dy=0.25)), (F60 * 2, S(dy=0.25, **_P))]
                    + [(9 - F60 * 8, S(**_P))])
SHARD['wake'] = SHARD['stretch']
SHARD['loaf'] = SHARD['settle'] = SHARD['sleeping']


def m_blink(eyes_after='open', **pose):
    return [(2 * F60, Mo(eyes='half', dy=0.5, **pose)), (4 * F60, Mo(eyes='blink', dy=1, **pose)),
            (2 * F60, Mo(eyes='half', dy=0.5, **pose)), (F60, Mo(eyes=eyes_after, dy=0.25, **pose))]


def m_breathe(ticks, rise=0.75, move=3, steps=9, **pose):
    up = eased(0, -rise, steps)
    down = eased(-rise, 0, steps)
    hold = (ticks - 2 * move) / 2
    return ([(move / steps, Mo(dy=v, **pose)) for v in up] + [(hold, Mo(dy=-rise, **pose))]
            + [(move / steps, Mo(dy=v, **pose)) for v in down] + [(hold, Mo(**pose))])


def m_shake(cycles, ears, eyes_a, eyes_b, paws, feet_a, feet_b, tail='up', cycle_ticks=2):
    frames = []
    beats = [(-1, 'squash', eyes_a, feet_a), (-0.5, 'crouch', eyes_a, 'stand'), (0.5, 'dip', eyes_b, 'stand'),
             (1, 'stand', eyes_b, feet_b), (0.5, 'dip', eyes_b, 'stand'), (-0.5, 'crouch', eyes_a, 'stand')]
    for _ in range(cycles):
        for dx, body, eyes, legs in beats:
            frames.append((cycle_ticks / len(beats), Mo(body, ears, eyes, legs, tail, paws, dx=dx)))
    return frames


def m_swing(ticks, steps=12):
    frames = []
    for k in range(steps):
        phase = 2 * math.pi * k / steps
        dx = -math.cos(phase)
        going_right = math.sin(phase) > 0
        legs = 'hangL' if dx < -0.6 else 'hangR' if dx > 0.6 else 'hang' if going_right else 'hangBack'
        frames.append((ticks / steps, Mo('stand', 'airplane', 'wide', legs, 'hang', dx=round(dx * 4) / 4, shadow=False)))
    return frames


def m_loaf_idle():
    # Curled up asleep, facing front and holding still: only the Zs above her move.
    return [(16, Mo('loaf', 'loaf', 'shut', 'none', 'loaf'))]


MOCHI = {
    'idle': (m_breathe(12, rise=0.75, tail='up')
             + [(6, Mo(tail='sway'))] + m_blink(tail='sway') + [(6 - 9 * F60, Mo(tail='sway'))]
             + [(6, Mo(tail='up')), (3, Mo(ears='twitchL', tail='sway')), (7, Mo(tail='sway'))]),
    'look': ([(F60 * 2, Mo(eyes='open', tail='up')), (5 - F60 * 2, Mo(eyes='lookL', tail='sway'))]
             + m_blink('lookR', tail='sway')
             + [(5 - F60 * 2, Mo(eyes='lookR', tail='sway')), (3, Mo(ears='twitchL', tail='up')),
                (7 - F60 * 7, Mo(tail='up'))]),
    'loaf': m_loaf_idle(),
    'settle': ([(2, Mo('dip', 'stand', 'half', 'crouch', 'down', dy=0.5)),
                (3, Mo('squash', 'loaf', 'blink', 'crouch', 'down', dy=1)),
                (5, Mo('loaf', 'loaf', 'blink', 'none', 'down'))]
               + [(10, Mo('loaf', 'loaf', 'shut', 'none', 'loaf'))]),
    'wake': ([(F60 * 2, Mo('crouch', 'airplane', 'squint', 'crouch', 'up', 'stretch', dy=0.5)),
              (4 - F60 * 2, Mo('squash', 'airplane', 'squint', 'crouch', 'puff', 'stretch', dy=1)),
              (F60 * 2, Mo('dip', 'stand', 'happy', 'stand', 'puff', 'cheer')),
              (4 - F60 * 2, Mo('tall', 'stand', 'happy', 'stand', 'puff', 'up')),
              (3, Mo(eyes='happy', tail='up'))]),
    'poke': ([(1.5, Mo('crouch', 'airplane', 'squint', 'crouch', 'puff')),
              (1.5, Mo('squash', 'airplane', 'squint', 'crouch', 'puff')),
              (F60 * 2, Mo('dip', 'stand', 'happy', 'stand', 'puff')),
              (F60 * 2, Mo('stand', 'stand', 'happy', 'stand', 'puff', dy=-0.5)),
              (8 - F60 * 4, Mo(eyes='happy', tail='sway'))]),
    'hop': ([(F60 * 2, Mo('crouch', 'stand', 'happy', 'crouch', 'puff')),
             (2 - F60 * 2, Mo('turn', 'turn', 'turn', 'turn', 'turn')),
             (1, Mo('stand', 'stand', 'happy', 'stand', 'puff', 'up', dy=-0.75)),
             (2, mirror(Mo('turn', 'turn', 'turn', 'turn', 'turn'))),
             (F60 * 2, Mo('dip', 'stand', 'happy', 'stand', 'puff')),
             (2 - F60 * 4, Mo('squash', 'stand', 'happy', 'crouch', 'up')),
             (F60 * 2, Mo('crouch', 'stand', 'happy', 'stand', 'up')),
             (9, Mo(eyes='happy', tail='up'))]),
    'tickle': [(0.5, Mo('stand', 'stand', 'happy', ('left', 'right', 'kick')[(j // 2) % 3],
                        'puff' if (j // 2) % 2 else 'up', 'cheer' if j % 2 else 'up', dy=0.25 if j % 2 else 0))
               for j in range(32)],
    'dangle': m_swing(8),
    'flat': [(1, Mo('flat', 'flatLow', 'flat', 'none', 'flat'))],
    'happy': ([(1.5, Mo('squash', 'stand', 'happy', 'crouch', 'puff')),
               (F60 * 2, Mo('crouch', 'stand', 'happy', 'stand', 'puff', 'up')),
               (F60 * 2, Mo('stand', 'stand', 'happy', 'stand', 'puff', 'cheer', dy=-0.5)),
               (3.5 - F60 * 4, Mo('stand', 'stand', 'happy', 'stand', 'puff', 'up', dy=-0.75)),
               (1.5, Mo('dip', 'stand', 'happy', 'stand', 'puff', 'cheer')),
               (1.5, Mo('stand', 'stand', 'happy', 'stand', 'up'))]),
    'worry': ([(6, Mo('squash', 'airplane', 'worry', 'crouch', 'down'))]
              + [(F60 * 2, Mo('squash', 'airplane', 'half', 'crouch', 'down')),
                 (F60 * 4, Mo('squash', 'airplane', 'blink', 'crouch', 'down')),
                 (F60 * 2, Mo('squash', 'airplane', 'half', 'crouch', 'down'))]
              + [(F60 * 2, Mo('squash', 'airplane', 'worry', 'crouch', 'down', dy=v)) for v in eased(0, 0.75, 3)]
              + [(5 + 4 * F60, Mo('squash', 'airplane', 'worry', 'crouch', 'down', dy=0.75))]
              + [(F60 * 2, Mo('squash', 'airplane', 'worry', 'crouch', 'down', dy=v)) for v in eased(0.75, 0, 3)]),
    'salute': [(F60 * 2, Mo('crouch', 'stand', 'happy', 'stand', 'up')),
               (F60 * 2, Mo('stand', 'stand', 'happy', 'stand', 'puff', 'salute', dy=-0.25)),
               (12 - F60 * 4, Mo('stand', 'stand', 'happy', 'stand', 'up', 'salute'))],
    'wow': [(F60 * 2, Mo('squash', 'airplane', 'wide', 'crouch', 'puff')),
            (F60 * 2, Mo('crouch', 'stand', 'wide', 'stand', 'puff', 'up')),
            (F60 * 3, Mo('stand', 'stand', 'wide', 'stand', 'puff', 'up', dy=-0.5)),
            (10 - F60 * 7, Mo('tall', 'stand', 'wide', 'stand', 'puff', 'up'))],
    'tilt': [(F60 * 2, Mo('stand', 'twitchL', 'open', 'stand', 'up')),
             (4, Mo('stand', 'twitchL', 'up', 'stand', 'sway', dy=0.25)),
             (4, Mo('stand', 'stand', 'up', 'stand', 'sway', dy=0.5)),
             (5 - F60 * 2, Mo('stand', 'twitchR', 'up', 'stand', 'sway', dy=0.25))],
    'gaze': [(4 - F60 * 2, Mo('stand', 'stand', 'up', 'stand', 'up')),
             (F60 * 2, Mo('stand', 'twitchL', 'open', 'stand', 'up')),
             (4, Mo('stand', 'stand', 'lookL', 'stand', 'sway'))],
    'typing': [(0.5, Mo('squash', 'stand', 'down', 'crouch', 'up', 'type1' if i % 2 else 'type2',
                        dy=0.25 if i % 2 else 0)) for i in range(16)],
}
MOCHI['sleeping'] = m_loaf_idle()
MOCHI['stretch'] = MOCHI['wake']
MOCHI['happyHeart'] = MOCHI['happy']
MOCHI['error'] = MOCHI['worry']
MOCHI['thinking'] = MOCHI['tilt']
# Pressed under Claude蟹: ears flat to the sides, lids half down, a strain now and then.
_MP = dict(body='pressed', ears='airplane', eyes='half', legs='kneel', tail='down')
MOCHI['pressed'] = ([(9, Mo(**_MP)), (F60 * 2, Mo(dy=0.25, **_MP))]
                    + [(F60 * 4, Mo(**{**_MP, 'eyes': 'blink'}, dy=0.25)), (F60 * 2, Mo(dy=0.25, **_MP))]
                    + [(9 - F60 * 8, Mo(**_MP))])
MOCHI['compacting'] = MOCHI['loaf']
MOCHI['angry'] = m_shake(4, 'airplane', 'angry', 'angry', 'none', 'left', 'right')
MOCHI['yawn'] = MOCHI['settle']

MOCHI['slashCompact'] = list(compact_frames(
    Mo('stand', 'stand', 'wide', 'stand', 'puff'),
    [Mo('crouch', 'stand', 'down', 'crouch', 'puff', 'type1'),
     Mo('squash', 'stand', 'squint', 'crouch', 'puff', 'type2')],
    Mo('stand', 'stand', 'happy', 'stand', 'puff', 'up'),
))
MOCHI['slashLearnBook'] = [
    (5, with_props(Mo('stand', 'stand', 'down', 'stand', 'down'), BOOK[0])),
    (2, with_props(Mo('dip', 'twitchL', 'blink', 'stand', 'up', 'type1'), BOOK[1])),
    (5, with_props(Mo('stand', 'stand', 'down', 'stand', 'sway'), BOOK[0])),
    (2, with_props(Mo('dip', 'twitchR', 'down', 'stand', 'up', 'type2'), BOOK[1])),
    (7, with_props(Mo('stand', 'stand', 'happy', 'stand', 'up'), BOOK[0])),
    (5, with_props(Mo('stand', 'stand', 'happy', 'stand', 'sway'), BOOK[0])),
]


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


def place(v):
    v = round(v, 2)
    return int(v) if v == int(v) else v


def frame_rects(frame):
    return [[x, place(y + LOWER), w, h, c] for x, y, w, h, c in layered_rects(frame)]


def layered_rects(frame):
    if not isinstance(frame, Layered):
        return rects(frame)
    out = []
    for layer, ox, oy in frame:
        if not layer:
            continue
        # A quarter of a pixel is the finest step: about 0.7 px on screen, finer reads the same.
        qx, qy = round(ox * 4) / 4, round(oy * 4) / 4
        out.extend([place(x + qx), place(y + qy), w, h, c] for x, y, w, h, c in rects(layer))
    return out


def clip(frames):
    fr = []
    clock = 0.0
    for ticks, pixels in frames:
        assert ticks > 0, 'a frame needs time'
        # Times add up in exact ticks and round once, so no frame drifts off its 60 fps slot.
        start = round(clock * TICK)
        clock += ticks
        ms = round(clock * TICK) - start
        rectangles = frame_rects(pixels)
        if fr and rectangles == fr[-1]['rects']:
            fr[-1]['ms'] += ms
        elif ms > 0:
            fr.append({'ms': ms, 'rects': rectangles})
    return {'ms': sum(frame['ms'] for frame in fr), 'frames': fr}


def build(table):
    return {name: clip(frames) for name, frames in table.items()}


clips = {'clawd': build(SHARD), 'cat': build(MOCHI)}
for who, table in clips.items():
    for name, c in table.items():
        prop_scene = name.startswith('slash') or name in ('typing', 'compacting')
        left, top, right = (-3, -9, 20) if prop_scene else (-1, -3, 17)
        for frame in c['frames']:
            for x, y, w, h, _ in frame['rects']:
                assert left <= x and x + w <= right and top <= y and y + h <= 12, (who, name, x, y, w, h)

dark = [COLORS[k][0] for k in KEYS]
light = [COLORS[k][1] for k in KEYS]
lines = [
    '// SPDX-License-Identifier: GPL-3.0-only',
    '// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)',
    '// Copyright (C) 2026 RMvdesi (the PixelClip format and clip names of Prism\'s companion stage)',
    '// Modified 2026-12-06: generated by tools/build_facet_pets.py from original Facet art.',
    '// Shard and Mochi share clip names and timings with the upstream stage. Do not edit by hand.',
    '',
    '/** Shard takes the stage\'s clawd slot, Mochi the cat slot. */',
    "export const CLEAN_NAMES = { clawd: 'Claude蟹', cat: 'Gemini猫' }",
    f'export const PIXEL_PALETTE = {json.dumps(dark)}',
    f'export const PIXEL_PALETTE_LIGHT = {json.dumps(light)}',
    'export const PIXEL_PALETTES = { dark: PIXEL_PALETTE, light: PIXEL_PALETTE_LIGHT }',
    'export const PIXEL_CLIPS = {',
    *(line for actor, table in clips.items() for line in [
        f'  {actor}: {{',
        *(f'    {name}: {json.dumps(data, separators=(",", ":"))},' for name, data in table.items()),
        '  },',
    ]),
    '}',
    '',
]
open(OUT, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
for who, table in clips.items():
    print(who, ' '.join(f'{k}:{len(v["frames"])}' for k, v in table.items()))
