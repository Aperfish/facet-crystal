# SPDX-License-Identifier: GPL-3.0-only
"""Render the bundled Facet companions as two labeled PNG contact sheets."""

import argparse
import json
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SECTIONS = (
    ("Shard / Idle and work", "clawd", "idle look thinking typing compacting sleeping angry"),
    ("Shard / Reactions and physics", "clawd",
     "happy happyHeart error worry poke hop tickle dangle flat salute wow gaze yawn stretch"),
    ("Shard / Slash commands", "clawd",
     "slashPlan slashGoal slashBoost slashTeam slashBrowser slashCompact slashSchedule slashGrill slashLearnBulb"),
    ("Mochi / Idle, reactions and slash commands", "cat",
     "idle look loaf settle wake poke hop tickle dangle flat happy worry salute wow tilt gaze sleeping slashCompact slashLearnBook"),
)
THEMES = {
    "dark": ("#16151e", "#21212d", "#373849", "#f8f2f7", "#b8b6ca"),
    "light": ("#f7f5f0", "#fffdfa", "#e1d9dc", "#342537", "#584f65"),
}
SCALE = 6
MARGIN = 44
GAP = 20
CARD_W = 612
CARD_H = 193
COLS = 3
KEYFRAMES_PER_CARD = 4


def font(points, bold=False):
    filename = "segoeuib.ttf" if bold else "segoeui.ttf"
    path = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts" / filename
    try:
        return ImageFont.truetype(str(path), points)
    except OSError:
        return ImageFont.load_default(size=points)


def read_art():
    source = (ROOT / "hooks" / "clean-pixels.js").read_text(encoding="utf-8")
    palettes = {}
    for scheme, token in (("dark", "PIXEL_PALETTE"), ("light", "PIXEL_PALETTE_LIGHT")):
        palettes[scheme] = json.loads(source.split(f"export const {token} = ", 1)[1].splitlines()[0])
    clips = {}
    for line in source.split("export const PIXEL_CLIPS = {\n", 1)[1].splitlines():
        if line.startswith("  ") and not line.startswith("    ") and line.endswith("{"):
            actor = line.strip().removesuffix(": {")
            clips[actor] = {}
        elif line.startswith("    "):
            name, frames = line.strip().removesuffix(",").split(": ", 1)
            clips[actor][name] = json.loads(frames)
    return palettes, clips


def keyframes(name, clip):
    start = 0
    frames = {}
    for frame in clip["frames"]:
        frames[start] = frame["rects"]
        start += frame["ms"]
    if len(frames) <= KEYFRAMES_PER_CARD:
        return list(frames.items())
    samples = {
        "typing": (0, 100),
        "angry": (0, 100),
        "error": (0, 100),
        "slashPlan": (0, 300, 1200, 1600),
        "compacting": (0, 600, 1200, 1600),
        "slashCompact": (0, 600, 1200, 1600),
        "hop": (0, 200, 400, 500),
        "slashLearnBook": (0, 500, 1200, 1400),
        "slashLearnBulb": (0, 800, 900, 1800),
    }
    chosen = samples.get(name, tuple((start * i) // KEYFRAMES_PER_CARD for i in range(KEYFRAMES_PER_CARD)))
    return [(at, frames[at]) for at in dict.fromkeys(max(t for t in frames if t <= ms) for ms in chosen)]


def render(scheme, palette, clips):
    bg, card, border, ink, muted = THEMES[scheme]
    width = MARGIN * 2 + COLS * CARD_W + (COLS - 1) * GAP
    y = 141
    section_sizes = [(len(names.split()) + COLS - 1) // COLS for _, _, names in SECTIONS]
    height = y + sum(46 + rows * (CARD_H + GAP) + 26 for rows in section_sizes) + MARGIN
    sheet = Image.new("RGBA", (width, height), bg)
    overlay = Image.new("RGBA", sheet.size)
    draw = ImageDraw.Draw(sheet)
    pixels = ImageDraw.Draw(overlay)
    draw.text((MARGIN, 33), f"Facet companions   /   {scheme.capitalize()} palette", ink, font=font(44, True))
    draw.text((MARGIN, 92), "Shard + Mochi  •  49 clips  •  Keyframes at 6×  •  Timing shown in milliseconds",
              muted, font=font(24))
    for (label, actor, names), rows in zip(SECTIONS, section_sizes):
        draw.text((MARGIN, y), label, ink, font=font(27, True))
        y += 46
        for index, name in enumerate(names.split()):
            clip = clips[actor][name]
            x = MARGIN + index % COLS * (CARD_W + GAP)
            top = y + index // COLS * (CARD_H + GAP)
            draw.rounded_rectangle((x, top, x + CARD_W, top + CARD_H), 12, card, outline=border, width=1)
            draw.text((x + 16, top + 9), name, ink, font=font(22, True))
            draw.text((x + CARD_W - 16, top + 12), f"{clip['ms']} ms", muted, font=font(17), anchor="rt")
            for i, (ms, rects) in enumerate(keyframes(name, clip)):
                tile = x + 16 + i * 145
                ox, oy = tile + 18, top + 89
                draw.line((tile, oy + 60, tile + 137, oy + 60), fill=border)
                draw.text((tile + 66, top + 169), f"{ms} ms", muted, font=font(14), anchor="mt")
                for rx, ry, w, h, color in rects:
                    x1, y1 = ox + rx * SCALE, oy + ry * SCALE
                    pixels.rectangle((x1, y1, x1 + w * SCALE - 1, y1 + h * SCALE - 1), fill=palette[color])
        y += rows * (CARD_H + GAP) + 26
    return Image.alpha_composite(sheet, overlay).convert("RGB")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="existing directory for the PNG contact sheets")
    args = parser.parse_args()
    palettes, clips = read_art()
    for scheme, palette in palettes.items():
        out = args.output / f"facet-pets-{scheme}.png"
        render(scheme, palette, clips).save(out, optimize=True)
        print(out)


if __name__ == "__main__":
    main()
