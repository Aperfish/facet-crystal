// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (dual-mascot-rig.js: the Clawd and cat rigs, poses and palettes)
// Modified 2026-12-04: new tool. Runs Prism's own buildClipLayers/drawLayerSet against a
// recording canvas, tick by tick, and writes hooks/prism-clips.js: frames as vector paths
// played with CSS.
// Modified 2026-12-04: one clip set per actor, so Clawd and the cat are drawn as two
// separate pictures: Clawd's follow the app, the cat's its own idle, doze and wake.
//
// TEST BUILD: Prism's Clawd is drawn after Anthropic's character and its cat reuses
// Clawd's legs, mouth and eyes. Neither is cleared for distribution; see NOTICE.
//
// Run: node tools/build_prism_pets.cjs <path to obsidian-prism/dual-mascot-rig.js> hooks/prism-clips.js
'use strict'
const fs = require('fs')
const rig = require(require('path').resolve(process.argv[2]))
const OUT = process.argv[3]
const TICK = rig.TICK // 100 ms

/** Prism's sleep symbol: z1 for four ticks, z2 for four (dual-mascot-rig.js, the stage's sym pick). */
const zzz = t => (t % 8 < 4 ? 'z1' : 'z2')

/** Prism's click reactions, the same for both: petting, spin hop, tickle jiggle. */
const REACTIONS = {
  poke: { ticks: 16, pose: 'pet', opts: t => ({ clipTick: t, sym: 'heart' }) },
  hop: { ticks: 16, pose: 'spinHop', opts: t => ({ clipTick: t, sym: 'spark' }) },
  tickle: { ticks: 16, pose: 'jiggle', opts: t => ({ clipTick: t, sym: 'note' }) },
}

/** Per actor: clip → Prism pose, ticks to render, per-tick options (as Prism's stage sets them). */
const ACTORS = {
  clawd: {
    idle: { ticks: 24, pose: 'idle', opts: t => ({ blink: t === 17 }) },
    look: { ticks: 20, pose: 'lookNod', opts: t => ({ clipTick: t, face: 'right', param: 5 }) },
    // Prism's stage also turns the whole actor -9 degrees about grid (8, 10); pets.js adds that.
    thinking: { ticks: 12, pose: 'tilt', opts: t => ({ clipTick: t, sym: 'q' }), rot: -9 },
    typing: { ticks: 16, pose: 'write', opts: t => ({ clipTick: t, face: 'left', sym: 'note' }) },
    compacting: { ticks: 28, pose: 'slashCompact', opts: t => ({ clipTick: t }) },
    happy: { ticks: 8, pose: 'happy', opts: t => ({ clipTick: t, sym: 'spark' }) },
    error: { ticks: 8, pose: 'worry', opts: t => ({ clipTick: t }) },
    sleeping: { ticks: 16, pose: 'sleep', opts: t => ({ clipTick: t, sym: zzz(t) }) },
    ...REACTIONS,
  },
  cat: {
    // Four seconds of idle: a blink, a left ear twitch, a double blink, a right twitch.
    idle: {
      ticks: 40,
      pose: 'idle',
      opts: t => ({
        blink: t === 9 || t === 29 || t === 31,
        earTwitch: t === 15 || t === 16 ? 'L' : t === 36 ? 'R' : null,
      }),
    },
    look: { ticks: 20, pose: 'lookNod', opts: t => ({ clipTick: t, face: 'left', param: 9 }) },
    loaf: { ticks: 16, pose: 'loaf', opts: t => ({ clipTick: t, sym: zzz(t) }) },
    // Prism's cat settling down: a stretch, then the loaf with its z from tick 18 (catStretch).
    settle: { ticks: 20, pose: 'catStretch', opts: t => ({ clipTick: t }) },
    // Prism's wake from a doze: startClip(actor, 'stretch', 1100).
    wake: { ticks: 11, pose: 'stretch', opts: t => ({ clipTick: t }) },
    ...REACTIONS,
  },
}

/** Prism's rotation pivot, in grid pixels from the actor's origin (dual-mascot-rig.js: OX + 8, OY + 10). */
const PIVOT = { x: 8, y: 10 }

/** One frame of one actor: runs of [x, y, w, color] in grid pixels. */
function frame(kind, pose, tick, opts) {
  const runs = []
  const ctx = {
    fillStyle: '',
    fillRect(x, y, w) {
      runs.push([x, y, w, this.fillStyle])
    },
  }
  rig.mascotArt.drawMainActor(ctx, kind, pose, tick, 0, 0, 1, opts)
  return runs
}

/** Frames with holds: consecutive identical frames merge. */
function timeline(kind, spec) {
  const out = []
  for (let t = 0; t < spec.ticks; t++) {
    const runs = frame(kind, spec.pose, t, spec.opts(t))
    const key = JSON.stringify(runs)
    const last = out[out.length - 1]
    if (last && last.key === key) last.hold++
    else out.push({ key, runs, hold: 1 })
  }
  return out
}

const colors = new Map()
const PX = rig.PX // 3 CSS px per grid pixel, as Prism draws them

/** A run's corners, turned by `rot` degrees about the pivot when the clip is drawn turned. */
function corners(x, y, w, rot) {
  const pts = [[x, y], [x + w, y], [x, y + 1], [x + w, y + 1]]
  if (!rot) return pts
  const a = (rot * Math.PI) / 180
  const c = Math.cos(a), s = Math.sin(a)
  return pts.map(([px, py]) => {
    const dx = px - PIVOT.x, dy = py - PIVOT.y
    return [PIVOT.x + dx * c - dy * s, PIVOT.y + dx * s + dy * c]
  })
}

function groups(tl, prefix) {
  const total = tl.reduce((n, f) => n + f.hold, 0)
  const css = []
  const gs = []
  let at = 0
  tl.forEach((f, i) => {
    const a = (at * 100) / total, b = ((at + f.hold) * 100) / total
    const name = `${prefix}${i}`
    if (tl.length > 1) {
      css.push(a === 0
        ? `@keyframes ${name} { 0% { opacity: 1; } ${b.toFixed(3)}% { opacity: 0; } 100% { opacity: 0; } }`
        : `@keyframes ${name} { 0% { opacity: 0; } ${a.toFixed(3)}% { opacity: 1; } ${b.toFixed(3)}% { opacity: 0; } 100% { opacity: 0; } }`)
    }
    const byColor = new Map()
    for (const [x, y, w, c] of f.runs) {
      byColor.set(c, (byColor.get(c) || '') + `M${x} ${y}h${w}v1h-${w}z`)
    }
    const paths = [...byColor].map(([c, d]) => `<path class="${colors.get(c)}" d="${d}"/>`).join('')
    const still = i === 0 ? ' still' : ''
    // pets.js adds a delay after "step-end" so a clip shown mid-timeline starts at its first frame.
    const anim = tl.length > 1 ? ` style="animation: ${name} ${total * TICK}ms step-end infinite"` : ''
    gs.push(`<g class="f${still}"${anim}>${paths}</g>`)
    at += f.hold
  })
  return { css: css.join('\n'), g: gs.join('') }
}

const clips = {}
const view = {}
for (const [kind, specs] of Object.entries(ACTORS)) {
  const all = {}
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const [name, spec] of Object.entries(specs)) {
    const tl = timeline(kind, spec)
    all[name] = tl
    for (const f of tl) {
      for (const [x, y, w, c] of f.runs) {
        for (const [px, py] of corners(x, y, w, spec.rot)) {
          minX = Math.min(minX, Math.floor(px)); maxX = Math.max(maxX, Math.ceil(px))
          minY = Math.min(minY, Math.floor(py)); maxY = Math.max(maxY, Math.ceil(py))
        }
        if (!colors.has(c)) colors.set(c, `c${colors.size}`)
      }
    }
  }
  clips[kind] = {}
  for (const name of Object.keys(specs)) {
    const r = groups(all[name], `${kind}-${name}-`)
    const ms = all[name].reduce((n, f) => n + f.hold, 0) * TICK
    if (/<image|href|script/.test(r.g + r.css)) throw new Error(`not pure vector: ${kind} ${name}`)
    console.log(kind.padEnd(6), name.padEnd(11), String(r.g.length + r.css.length).padStart(6), 'chars', ms, 'ms')
    clips[kind][name] = { css: r.css, g: r.g, ms }
  }
  view[kind] = { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
  console.log(kind, 'box', view[kind])
}

// One vertical range for both, so their feet stand on the same line when drawn side by side.
const top = Math.min(...Object.values(view).map(v => v.y))
const bottom = Math.max(...Object.values(view).map(v => v.y + v.height))
for (const v of Object.values(view)) Object.assign(v, { y: top, height: bottom - top })

const fills = [...colors].map(([c, cls]) => `.${cls} { fill: ${c}; }`).join(' ')
const lines = [
  '// SPDX-License-Identifier: GPL-3.0-only',
  '// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)',
  "// Copyright (C) 2026 RMvdesi (Prism's Clawd and cat companions, dual-mascot-rig.js)",
  "// Modified 2026-12-04: generated by tools/build_prism_pets.cjs from Prism's own rig; do not edit.",
  "// TEST BUILD, personal use only: Prism's Clawd is drawn after Anthropic's character and its cat",
  "// reuses Clawd's legs, mouth and eyes, so this file is not cleared for distribution (see NOTICE).",
  '',
  '/** Per actor, each clip: frame groups, their keyframes, one loop in ms. */',
  `export const PRISM_CLIPS = ${JSON.stringify(clips)}`,
  '',
  `export const PRISM_FILLS = ${JSON.stringify(fills)}`,
  '',
  '/** Per actor, the box every clip fits in, in grid pixels; `px` CSS px per grid pixel; `pivot` for a turn. */',
  `export const PRISM_VIEW = ${JSON.stringify({ ...view, px: PX, pivot: PIVOT })}`,
  '',
]
fs.writeFileSync(OUT, lines.join('\n'))
console.log('colors', colors.size)
