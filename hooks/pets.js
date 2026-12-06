// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism's companion stage: idle, look-around, doze and wake timing)
// Modified 2026-12-04: new file. Assembles the companions' SVG from timed clips. A rest
// SVG plays its whole timeline in CSS with no timer outside it: an opening clip (a cheer,
// an error, a reaction to a click), then idle, a look around at 25 s, sleep from 60 s.
// Modified 2026-12-04: Clawd and the cat are two pictures with timelines of their own.
// Clawd's follow the app (thinking with Prism's -9 degree head tilt, typing, compacting,
// the rest); the cat keeps its own idle, look and doze cycle and sleeps while Clawd works.
// Modified 2026-12-05: use Prism's rest and reaction timing, and keep a poked cat awake during work.
// Modified 2026-12-05: draw stage motion, food props and duet poses using vector frames.
// Modified 2026-12-06: use the same Shard, Mochi and props as the interactive stage.
// Modified 2026-12-06: the companions doze after 3 minutes idle (2 in the quiet hours), not 45 s (30 s).

import { PIXEL_CLIPS, PIXEL_PALETTES } from './clean-pixels.js'
import { CLAWD_QUESTION, PET_PROPS } from './pet-props.js'

const LOOK_AT_MS = 25_000
const CAT_AWAKE_MS = 20_000
const CAT_LOAF_INTERVAL_MS = 9_000

/** Prism dozes sooner during its 23:00–05:00 quiet hours. */
/** Idle time before the companions doze: by day, and in the 23:00–05:00 quiet hours. */
export const DOZE_DAY_MS = 180_000
export const DOZE_NIGHT_MS = 120_000

export function prismDozeMs(hour = new Date().getHours()) {
  return hour >= 23 || hour < 5 ? DOZE_NIGHT_MS : DOZE_DAY_MS
}

const LEAD_MS = {
  happy: 1600, error: 3200, poke: 1100, hop: 700, tickle: 950, wake: 1100, settle: 2000,
  feedDonut: 2200, feedCoffee: 2200, land: 260, stack: 950,
  chatGreet: 2400, lookNod: 2000, readAlong: 1600, catRub: 1600,
}
const HOP = '@keyframes hop-height { 0%, 100% { transform: translateY(0); } 29% { transform: translateY(-2px); } 43%, 57% { transform: translateY(-4px); } 71% { transform: translateY(-2px); } 86% { transform: translateY(0); } }'


const STAGE_ART = {
  happy: { clawd: 'happyHeart', cat: 'happy' },
  error: { clawd: 'error', cat: 'worry' },
  toolError: { clawd: 'wow', cat: 'idle' },
  typeWrite: { clawd: 'typing', cat: 'idle' },
  codeCopied: { clawd: 'typing', cat: 'idle' },
  feedDonut: { clawd: 'poke', cat: 'poke' },
  feedCoffee: { clawd: 'poke', cat: 'poke' },
  land: { clawd: 'idle', cat: 'idle' },
  stack: { clawd: 'poke', cat: 'poke' },
  chatGreet: { clawd: 'poke', cat: 'tickle' },
  lookNod: { clawd: 'look', cat: 'look' },
  readAlong: { clawd: 'look', cat: 'look' },
  catRub: { clawd: 'poke', cat: 'look' },
}

/** Group same-color rectangles into one path to keep the fallback SVG small. */
function pathsFor(rects) {
  const paths = new Map()
  for (const [x, y, w, h, color] of rects) {
    const d = `M${x} ${y}h${w}v${h}h-${w}z`
    paths.set(color, (paths.get(color) ?? '') + d)
  }
  return [...paths].map(([color, d]) => `<path fill="${color}" d="${d}"/>`).join('')
}

function propSvg(name) {
  return pathsFor(PET_PROPS[name].map(([x, y, color]) => [x, y, 1, 1, color]))
}

function stageLeadArt(lead, art, keys) {
  if (lead === 'feedDonut') {
    const donut = propSvg('donut0')
    const bite = propSvg('donut1')
    keys.push('@keyframes bite { 0% { opacity: 0; } 29% { opacity: 1; } 50%, 100% { opacity: 0; } }')
    keys.push('@keyframes whole { 0% { opacity: 1; } 29%, 100% { opacity: 0; } }')
    return `${art}<g style="animation: whole 2200ms step-end 1">${donut}</g><g style="opacity: 0; animation: bite 2200ms step-end 1">${bite}</g>`
  }
  if (lead === 'feedCoffee') {
    keys.push('@keyframes steam { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }')
    return `${art}<g style="animation: steam 600ms step-end infinite">${propSvg('coffee0')}</g><g style="animation: steam 600ms step-end 300ms infinite; opacity: 0">${propSvg('coffee1')}</g>`
  }
  if (lead === 'readAlong') {
    return art + propSvg('book')
  }
  if (lead === 'land') {
    keys.push('@keyframes land { 0% { transform: scale(1.12, 0.74); } 48% { transform: scale(0.96, 1.06); } 100% { transform: scale(1); } }')
    return `<g style="transform-origin: 8px 10px; animation: land 260ms step-end 1">${art}</g>`
  }
  return art
}

export const PET_VIEW = { x: -4, y: -10, width: 25, height: 23 }
const PX = 3
const SIZE = { width: PET_VIEW.width * PX, height: PET_VIEW.height * PX }
const QUESTION_ANGLE = -3
const QUESTION_PIVOT = { x: 8, y: 10 }

function questionRects(scheme) {
  const palette = PIXEL_PALETTES[scheme]
  const { x, y, rows, colors } = CLAWD_QUESTION
  const body = PIXEL_CLIPS.clawd.thinking.frames[0].rects
    .map(([rx, ry, w, h, c]) => [rx, ry, w, h, palette[c]])
  const ink = colors[scheme]
  const glyph = rows.flatMap((row, dy) => [...row].flatMap((pixel, dx) =>
    pixel === '.' ? [] : [[x + dx, y + dy, 1, 1, ink]]))
  return [...body, ...glyph]
}

/** CSS-pixel runs within PET_VIEW. The Client surface draws the fixed SVG geometry as Boxes. */
export function clawdQuestionPixels(scheme = 'dark') {
  const rects = questionRects(scheme).reverse()
  const radians = -QUESTION_ANGLE * Math.PI / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  const runs = []
  const open = new Map()
  for (let row = 0; row < SIZE.height; row++) {
    const dy = PET_VIEW.y + (row + 0.5) / PX - QUESTION_PIVOT.y
    let start = 0
    let previous
    for (let col = 0; col <= SIZE.width; col++) {
      const dx = PET_VIEW.x + (col + 0.5) / PX - QUESTION_PIVOT.x
      const x = QUESTION_PIVOT.x + dx * cos - dy * sin
      const y = QUESTION_PIVOT.y + dx * sin + dy * cos
      const color = col === SIZE.width
        ? undefined
        : rects.find(([rx, ry, w, h]) => x >= rx && x < rx + w && y >= ry && y < ry + h)?.[4]
      if (color === previous) continue
      if (previous !== undefined) {
        const width = col - start
        const key = [start, width, previous].join(':')
        const prior = open.get(key)
        if (prior && prior[1] + prior[3] === row) {
          prior[3]++
        } else {
          const rect = [start, row, width, 1, previous]
          runs.push(rect)
          open.set(key, rect)
        }
      }
      start = col
      previous = color
    }
  }
  return runs
}
export const PET_SIZE = { clawd: SIZE, cat: SIZE }

const pct = (ms, total) => ((Math.min(ms, total) * 100) / total).toFixed(4)

function clipArt(actor, name, palette, delay = 0, total = PIXEL_CLIPS[actor][name].ms) {
  const clip = PIXEL_CLIPS[actor][name]
  const css = []
  let t = 0
  const g = clip.frames.map(({ ms, rects }, i) => {
    const art = pathsFor(rects.map(([x, y, w, h, c]) => [x, y, w, h, palette[c]]))
    if (clip.frames.length === 1) return art
    const key = `${actor}-${name}-${i}-${total}`
    const start = pct(t, clip.ms)
    t += ms
    const end = pct(t, clip.ms)
    const stops = [
      i === 0 ? '0% { opacity: 1; }' : `0% { opacity: 0; } ${start}% { opacity: 1; }`,
      i === clip.frames.length - 1 ? '100% { opacity: 1; }' : `${end}%, 100% { opacity: 0; }`,
    ]
    css.push(`@keyframes ${key} { ${stops.join(' ')} }`)
    const offset = delay ? ` ${delay}ms` : ''
    return `<g class="f${i === 0 ? ' still' : ''}" style="animation: ${key} ${total}ms step-end${offset} infinite">${art}</g>`
  }).join('')
  return { g, css: css.join('\n') }
}

/**
 * One actor's picture: `lead` (a clip, or null) plays once, then the tail, which is a loop
 * (`{ loop }`) or a plan of sections (`{ plan, total }`).
 */
function picture(actor, lead, tail, nonce, view = {}) {
  const v = PET_VIEW
  const palette = PIXEL_PALETTES[view.scheme ?? 'dark']
  const size = PET_SIZE[actor]
  const clips = PIXEL_CLIPS[actor]
  const art = lead && (STAGE_ART[lead]?.[actor] ?? (Object.hasOwn(clips, lead) ? lead : 'idle'))
  const leadMs = art ? LEAD_MS[lead] ?? clips[art].ms : 0
  // A duet borrows the foreground without resetting the running idle timeline.
  const tailDelay = view.idleMs == null ? leadMs : -view.idleMs
  const css = new Map()
  const use = (clip, delay = 0, duration = clips[clip].ms) => {
    const { css: frames, g } = clipArt(actor, clip, palette, delay, duration)
    css.set(`${clip}-${duration}`, frames)
    return g
  }
  const keys = []
  const parts = []

  if (art) {
    keys.push(`@keyframes lead { 0% { opacity: 1; } 100% { opacity: 0; } }`, `@keyframes tail { 0% { opacity: 0; } 100% { opacity: 1; } }`)
    // Without animation the lead stays hidden and the tail shows.
    const leadFrames = lead === 'hop'
      ? `<g style="animation: hop-height ${leadMs}ms step-end 1">${use(art, 0, leadMs)}</g>`
      : use(art)
    if (lead === 'hop') keys.push(HOP)
    const stageArt = stageLeadArt(lead, leadFrames, keys)
    const mirror = view.mirror && (lead === 'lookNod' || lead === 'catRub' || lead === 'slashCompact')
      ? ' transform="translate(16 0) scale(-1 1)"' : ''
    parts.push(`<g${mirror} style="opacity: 0; animation: lead ${leadMs}ms step-end 1 forwards">${stageArt}</g>`)
  }
  let body
  if ('loop' in tail) {
    if (actor === 'clawd' && tail.loop === 'thinking') {
      const art = pathsFor(questionRects(view.scheme ?? 'dark'))
      body = `<g transform="rotate(${QUESTION_ANGLE} ${QUESTION_PIVOT.x} ${QUESTION_PIVOT.y})">${art}</g>`
    } else {
      body = use(tail.loop, tailDelay)
    }
  } else {
    // One frame group per clip, even where it returns several times in a plan.
    body = [...new Set(tail.plan.map(([clip]) => clip))].map((clip, i) => {
      const sections = tail.plan.filter(([name]) => name === clip)
      const visibility = new Map([[0, 0], [tail.total, 0]])
      for (const [, from, to] of sections) {
        visibility.set(from, 1)
        if (to > from && to < tail.total) visibility.set(to, 0)
      }
      const stops = [...visibility].sort(([a], [b]) => a - b)
      const k = stops.map(([at, alpha]) => `${pct(at, tail.total)}% { opacity: ${alpha}; }`)
      keys.push(`@keyframes sec${i} { ${k.join(' ')} }`)
      const still = tail.plan[0][0] === clip ? 1 : 0
      const from = sections[0][1]
      const art = use(clip, tailDelay + from)
      // With Clawd in the lead spot on the right, the two look inward.
      const face = clip === 'look' ? ' transform="translate(16 0) scale(-1 1)"' : ''
      return `<g${face} style="opacity: ${still}; animation: sec${i} ${tail.total}ms step-end ${tailDelay}ms 1 forwards">${art}</g>`
    }).join('')
  }
  if (view.moving) {
    keys.push('@keyframes sway { 0% { transform: rotate(-10deg); } 100% { transform: rotate(10deg); } }')
    parts.push(`<g style="transform-origin: 8px 3px; animation: sway 180ms ease-in-out infinite alternate">${body}</g>`)
  } else {
    parts.push(lead ? `<g style="animation: tail ${leadMs}ms step-end 1 forwards">${body}</g>` : body)
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.x} ${v.y} ${v.width} ${v.height}" ` +
    `width="${size.width}" height="${size.height}" shape-rendering="crispEdges">` +
    `<style>\n.f { opacity: 0; }\n.f.still { opacity: 1; }\n${[...css.values()].join('\n')}\n${keys.join('\n')}\n</style>` +
    `<g id="${actor}-${nonce}">${parts.join('')}</g></svg>`
  )
}

/** Clawd blinks, looks toward the cat, and dozes until work or a touch wakes it. */
export function clawdSvg(base, lead = null, nonce = 0, dozeMs = DOZE_DAY_MS, view = {}) {
  if (view.moving) return picture('clawd', null, { loop: 'dangle' }, nonce, view)
  if (base === 'rest') {
    const afterLook = LOOK_AT_MS + PIXEL_CLIPS.clawd.look.ms
    return picture('clawd', lead, {
      plan: [
        ['idle', 0, LOOK_AT_MS],
        ['look', LOOK_AT_MS, afterLook],
        ['idle', afterLook, dozeMs],
        ['sleeping', dozeMs, dozeMs],
      ],
      total: dozeMs,
    }, nonce, view)
  }
  return picture('clawd', lead, { loop: base }, nonce, view)
}

/** The cat alternates nine seconds awake and nine seconds loafing until stage doze. */
export function catSvg(base, lead = null, nonce = 0, dozeMs = 45_000, view = {}) {
  if (view.moving) return picture('cat', null, { loop: 'dangle' }, nonce, view)
  if (base === 'asleep') {
    if (lead === 'poke' || lead === 'hop' || lead === 'tickle' || lead === 'feedDonut' || lead === 'feedCoffee') {
      const awakeAfterReaction = CAT_AWAKE_MS - LEAD_MS[lead]
      return picture('cat', lead, {
        plan: [['idle', 0, awakeAfterReaction], ['loaf', awakeAfterReaction, awakeAfterReaction]],
        total: awakeAfterReaction,
      }, nonce, view)
    }
    return picture('cat', lead, { loop: 'loaf' }, nonce, view)
  }
  const plan = []
  for (let from = 0; from < dozeMs; from += 2 * CAT_LOAF_INTERVAL_MS) {
    const endIdle = Math.min(from + CAT_LOAF_INTERVAL_MS, dozeMs)
    const endLoaf = Math.min(from + 2 * CAT_LOAF_INTERVAL_MS, dozeMs)
    if (from <= LOOK_AT_MS && LOOK_AT_MS + PIXEL_CLIPS.cat.look.ms <= endIdle) {
      plan.push(['idle', from, LOOK_AT_MS], ['look', LOOK_AT_MS, endIdle])
    } else {
      plan.push(['idle', from, endIdle])
    }
    if (endLoaf > endIdle) plan.push(['loaf', endIdle, endLoaf])
  }
  plan.push(['loaf', dozeMs, dozeMs])
  return picture('cat', lead, { plan, total: dozeMs }, nonce, view)
}
