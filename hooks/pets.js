// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism's companion stage: idle, look-around, doze and wake timing)
// Modified 2026-12-04: new file. Assembles the companions' SVG from Prism clips. A rest
// SVG plays its whole timeline in CSS with no timer outside it: an opening clip (a cheer,
// an error, a reaction to a click), then idle, a look around at 25 s, sleep from 60 s.
// Modified 2026-12-04: Clawd and the cat are two pictures with timelines of their own.
// Clawd's follow the app (thinking with Prism's -9 degree head tilt, typing, compacting,
// the rest); the cat keeps its own idle, look and doze cycle and sleeps while Clawd works.
// Modified 2026-12-05: use Prism's rest and reaction timing, and keep a poked cat awake during work.
// Modified 2026-12-05: draw stage motion, Prism food props and duet poses using vector frames.

import { PRISM_CLIPS, PRISM_FILLS, PRISM_VIEW } from './prism-clips.js'

const LOOK_AT_MS = 25_000
const CAT_AWAKE_MS = 20_000
const CAT_LOAF_INTERVAL_MS = 9_000

/** Prism dozes sooner during its 23:00–05:00 quiet hours. */
export function prismDozeMs(hour = new Date().getHours()) {
  return hour >= 23 || hour < 5 ? 30_000 : 45_000
}

const LEAD_MS = {
  happy: 1600, error: 3200, poke: 1100, hop: 700, tickle: 950, wake: 1100, settle: 2000,
  feedDonut: 2200, feedCoffee: 2200, land: 260, stack: 950,
  chatGreet: 2400, lookNod: 2000, readAlong: 1600, catRub: 1600,
}
const HOP = '@keyframes hop-height { 0%, 100% { transform: translateY(0); } 29% { transform: translateY(-2px); } 43%, 57% { transform: translateY(-4px); } 71% { transform: translateY(-2px); } 86% { transform: translateY(0); } }'


const STAGE_ART = {
  feedDonut: { clawd: 'poke', cat: 'poke' },
  feedCoffee: { clawd: 'poke', cat: 'poke' },
  land: { clawd: 'idle', cat: 'idle' },
  stack: { clawd: 'poke', cat: 'poke' },
  chatGreet: { clawd: 'poke', cat: 'tickle' },
  lookNod: { clawd: 'look', cat: 'look' },
  readAlong: { clawd: 'look', cat: 'look' },
  catRub: { clawd: 'poke', cat: 'look' },
}

const PROP_COLORS = {
  p: '#dc829b', y: '#fed77f', w: '#fff2dd', n: '#86533d',
  D: '#e7dad1', m: '#b7a39c', s: '#ab7c57', k: '#735eb5',
}

/** The donut and cup use Prism's prop pixels, shifted inward to fit each SVG. */
function pixelProp(rows, x, y) {
  const paths = new Map()
  for (const [row, pixels] of rows.entries()) {
    for (const [col, color] of [...pixels].entries()) {
      if (color === '.') continue
      const d = `M${x + col} ${y + row}h1v1h-1z`
      paths.set(color, (paths.get(color) ?? '') + d)
    }
  }
  return [...paths].map(([color, d]) => `<path fill="${PROP_COLORS[color]}" d="${d}"/>`).join('')
}

function stageLeadArt(lead, art, keys) {
  if (lead === 'feedDonut') {
    const donut = pixelProp(['.ppp.', 'pywpp', 'pp.pn', 'nnnnn', '.nnn.'], 10, 4)
    const bite = pixelProp(['.pp..', 'pyw..', 'pp.pn', 'nnnnn', '.nnn.'], 10, 4)
    keys.push('@keyframes bite { 0% { opacity: 0; } 29% { opacity: 1; } 50%, 100% { opacity: 0; } }')
    keys.push('@keyframes whole { 0% { opacity: 1; } 29%, 100% { opacity: 0; } }')
    return `${art}<g style="animation: whole 2200ms step-end 1">${donut}</g><g style="opacity: 0; animation: bite 2200ms step-end 1">${bite}</g>`
  }
  if (lead === 'feedCoffee') {
    keys.push('@keyframes steam { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }')
    const cup = pixelProp(['DDDDD.', 'DnnnDD', 'DnnnD.', '.DDD..'], 9, 5)
    const steamA = pixelProp(['.m..m.', 'm..m..'], 9, 3)
    const steamB = pixelProp(['m..m..', '.m..m.'], 9, 3)
    return `${art}${cup}<g style="animation: steam 600ms step-end infinite">${steamA}</g><g style="animation: steam 600ms step-end 300ms infinite; opacity: 0">${steamB}</g>`
  }
  if (lead === 'readAlong') {
    const book = pixelProp(['ww.s.ww', 'wnnsnnw', 'sssssss', '.ss.ss.'], 4, 6)
    return art + book
  }
  if (lead === 'land') {
    keys.push('@keyframes land { 0% { transform: scale(1.12, 0.74); } 48% { transform: scale(0.96, 1.06); } 100% { transform: scale(1); } }')
    return `<g style="transform-origin: 8px 10px; animation: land 260ms step-end 1">${art}</g>`
  }
  return art
}

/** Prism's head tilt while thinking: its stage turns the whole actor -9 degrees (startClip(actor, 'tilt', 1100, { rot: -9 })). */
const THINKING_TURN = -9

const sizeOf = actor => ({ width: PRISM_VIEW[actor].width * PRISM_VIEW.px, height: PRISM_VIEW[actor].height * PRISM_VIEW.px })

export const PET_SIZE = { clawd: sizeOf('clawd'), cat: sizeOf('cat') }

/** A clip's frames, their loop held back `ms` so the clip starts on its first frame when it is shown. */
function framesFrom(actor, clip, ms) {
  const g = PRISM_CLIPS[actor][clip].g
  return ms !== 0 ? g.replace(/ (\d+)ms step-end infinite"/g, ` $1ms step-end ${ms}ms infinite"`) : g
}

const pct = (ms, total) => ((Math.min(ms, total) * 100) / total).toFixed(4)

/**
 * One actor's picture: `lead` (a clip, or null) plays once, then the tail, which is a loop
 * (`{ loop }`) or a plan of sections (`{ plan, total }`). `turn` turns the tail.
 */
function picture(actor, lead, tail, nonce, turn = 0, view = {}) {
  const v = PRISM_VIEW[actor]
  const size = PET_SIZE[actor]
  const clips = PRISM_CLIPS[actor]
  const art = lead && (STAGE_ART[lead]?.[actor] ?? lead)
  const leadMs = art ? LEAD_MS[lead] ?? clips[art].ms : 0
  // A duet borrows the foreground without resetting the running idle timeline.
  const tailDelay = view.idleMs == null ? leadMs : -view.idleMs
  const css = new Map()
  const use = clip => css.set(clip, clips[clip].css)
  const keys = []
  const parts = []

  if (art) {
    use(art)
    keys.push(`@keyframes lead { 0% { opacity: 1; } 100% { opacity: 0; } }`, `@keyframes tail { 0% { opacity: 0; } 100% { opacity: 1; } }`)
    // Without animation the lead stays hidden and the tail shows.
    const leadFrames = lead === 'hop'
      ? `<g style="animation: hop-height ${leadMs}ms step-end 1">${clips.hop.g.replaceAll(` ${clips.hop.ms}ms step-end`, ` ${leadMs}ms step-end`)}</g>`
      : clips[art].g
    if (lead === 'hop') keys.push(HOP)
    const stageArt = stageLeadArt(lead, leadFrames, keys)
    const mirror = view.mirror && (lead === 'lookNod' || lead === 'catRub')
      ? ' transform="translate(16 0) scale(-1 1)"' : ''
    parts.push(`<g${mirror} style="opacity: 0; animation: lead ${leadMs}ms step-end 1 forwards">${stageArt}</g>`)
  }
  let body
  if ('loop' in tail) {
    use(tail.loop)
    body = framesFrom(actor, tail.loop, tailDelay)
  } else {
    // One frame group per clip, even where it returns several times in a plan.
    body = [...new Set(tail.plan.map(([clip]) => clip))].map((clip, i) => {
      use(clip)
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
      const art = framesFrom(actor, clip, tailDelay + from)
      // With Clawd in the lead spot on the right, the two look inward.
      const face = clip === 'look' ? ' transform="translate(16 0) scale(-1 1)"' : ''
      return `<g${face} style="opacity: ${still}; animation: sec${i} ${tail.total}ms step-end ${tailDelay}ms 1 forwards">${art}</g>`
    }).join('')
  }
  const turned = turn ? `<g transform="rotate(${turn} ${PRISM_VIEW.pivot.x} ${PRISM_VIEW.pivot.y})">${body}</g>` : body
  if (view.moving) {
    keys.push('@keyframes sway { 0% { transform: rotate(-10deg); } 100% { transform: rotate(10deg); } }')
    parts.push(`<g style="transform-origin: 8px 3px; animation: sway 180ms ease-in-out infinite alternate">${turned}</g>`)
  } else {
    parts.push(lead ? `<g style="animation: tail ${leadMs}ms step-end 1 forwards">${turned}</g>` : turned)
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.x} ${v.y} ${v.width} ${v.height}" ` +
    `width="${size.width}" height="${size.height}" shape-rendering="crispEdges">` +
    `<style>\n${PRISM_FILLS}\n.f { opacity: 0; }\n.f.still { opacity: 1; }\n${[...css.values()].join('\n')}\n${keys.join('\n')}\n</style>` +
    `<g id="${actor}-${nonce}">${parts.join('')}</g></svg>`
  )
}

/** Clawd blinks, looks toward the cat, and dozes until work or a touch wakes it. */
export function clawdSvg(base, lead = null, nonce = 0, dozeMs = 45_000, view = {}) {
  if (view.moving) return picture('clawd', null, { loop: 'idle' }, nonce, 0, view)
  if (base === 'rest') {
    const afterLook = LOOK_AT_MS + PRISM_CLIPS.clawd.look.ms
    return picture('clawd', lead, {
      plan: [
        ['idle', 0, LOOK_AT_MS],
        ['look', LOOK_AT_MS, afterLook],
        ['idle', afterLook, dozeMs],
        ['sleeping', dozeMs, dozeMs],
      ],
      total: dozeMs,
    }, nonce, 0, view)
  }
  return picture('clawd', lead, { loop: base }, nonce, base === 'thinking' ? THINKING_TURN : 0, view)
}

/** The cat alternates nine seconds awake and nine seconds loafing until stage doze. */
export function catSvg(base, lead = null, nonce = 0, dozeMs = 45_000, view = {}) {
  if (view.moving) return picture('cat', null, { loop: 'idle' }, nonce, 0, view)
  if (base === 'asleep') {
    if (lead === 'poke' || lead === 'hop' || lead === 'tickle' || lead === 'feedDonut' || lead === 'feedCoffee') {
      const awakeAfterReaction = CAT_AWAKE_MS - LEAD_MS[lead]
      return picture('cat', lead, {
        plan: [['idle', 0, awakeAfterReaction], ['loaf', awakeAfterReaction, awakeAfterReaction]],
        total: awakeAfterReaction,
      }, nonce, 0, view)
    }
    return picture('cat', lead, { loop: 'loaf' }, nonce, 0, view)
  }
  const plan = []
  for (let from = 0; from < dozeMs; from += 2 * CAT_LOAF_INTERVAL_MS) {
    const endIdle = Math.min(from + CAT_LOAF_INTERVAL_MS, dozeMs)
    const endLoaf = Math.min(from + 2 * CAT_LOAF_INTERVAL_MS, dozeMs)
    if (from <= LOOK_AT_MS && LOOK_AT_MS + PRISM_CLIPS.cat.look.ms <= endIdle) {
      plan.push(['idle', from, LOOK_AT_MS], ['look', LOOK_AT_MS, endIdle])
    } else {
      plan.push(['idle', from, endIdle])
    }
    if (endLoaf > endIdle) plan.push(['loaf', endIdle, endLoaf])
  }
  plan.push(['loaf', dozeMs, dozeMs])
  return picture('cat', lead, { plan, total: dozeMs }, nonce, 0, view)
}
