// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (composer HUD, usage-core.js)
// Modified 2026-12-05: new file, the panes' small pure-vector charts: token bar, cache ring,
// tok/s sparkline and look swatches.
// Modified 2026-12-05: every chart takes a unique id (two bars on screen no longer share one
// clipPath); colours follow the look's palette, with a light-scheme override for a look that
// follows the app; a stacked context-breakdown bar and legend squares.

import { DEFAULT_LOOK, LOOKS, MODES } from './palettes.js'

export const PART_LABELS = ['输入', '缓存写入', '缓存读取', '输出']

/** Which palette role each token part takes: input, cache write, cache read, output. */
const PART_ROLES = ['accent', 'warning', 'success', 'pro']

/** One mode's chart colours. */
export function modeInk(mode) {
  const r = mode.roles

  return {
    track: mode.gray.anchors['text-muted'] ?? mode.gray.anchors['text-primary'],
    text: mode.gray.anchors['text-primary'],
    parts: PART_ROLES.map(role => r[role]),
    accent: r.accent,
    good: r.success,
    mid: r.warning,
    bad: r.danger,
    pro: r.pro,
  }
}

/**
 * The chart colours of a look, for each scheme: a look that pins one mode draws in it for
 * both; a pair draws dark by default and light where the scheme is light.
 */
export function lookInk(look) {
  const one = LOOKS[look] ?? LOOKS[DEFAULT_LOOK]
  const dark = MODES[one.dark ?? one.light]
  const light = MODES[one.light ?? one.dark]

  return { dark: modeInk(dark), light: modeInk(light) }
}

let serial = 0

/** A fresh id for one drawing, so ids inside two SVGs on one page never collide. */
export function svgId(prefix = 'facet') {
  serial = (serial + 1) % 1_000_000

  return `${prefix}-${serial}`
}

/**
 * The drawing's own style: each class painted from the ink, dark first, and the light
 * scheme's colours where they differ. Scoped by the drawing's id.
 * `paints` maps a class to [css property, ink → colour].
 */
function inkStyle(id, ink, paints) {
  const rules = scheme =>
    Object.entries(paints)
      .map(([cls, [prop, pick]]) => `#${id} .${cls}{${prop}:${pick(ink[scheme])}}`)
      .join('')
  const dark = rules('dark')
  const light = rules('light')

  return `<style>${dark}${light === dark ? '' : `@media (prefers-color-scheme: light){${light}}`}</style>`
}

/** A segmented bar: the four counts as widths of one rounded bar. */
export function segmentSvg(counts, ink, id = svgId('facet-seg'), width = 220) {
  const total = counts.reduce((a, b) => a + b, 0)
  const clip = `${id}-clip`
  let x = 0
  const rects =
    total > 0
      ? counts
          .map((n, i) => {
            const w = (n / total) * width
            const rect = n > 0 ? `<rect class="p${i}" x="${x.toFixed(1)}" y="0" width="${Math.max(1, w).toFixed(1)}" height="10"/>` : ''
            x += w

            return rect
          })
          .join('')
      : ''
  const paints = { t: ['fill', i => i.track] }
  PART_ROLES.forEach((_, i) => {
    paints[`p${i}`] = ['fill', k => k.parts[i]]
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" width="${width}" height="10" viewBox="0 0 ${width} 10">${inkStyle(id, ink, paints)}<clipPath id="${clip}"><rect width="${width}" height="10" rx="5"/></clipPath><rect class="t" width="${width}" height="10" rx="5" fill-opacity="0.25"/><g clip-path="url(#${clip})">${rects}</g></svg>`
}

/**
 * A stacked bar of the context breakdown: `rows` of `{ tokens, cls }` across `max` tokens,
 * the rest left as track. `colors` maps each class to [dark, light] colours and an opacity.
 */
export function stackSvg(rows, max, colors, id = svgId('facet-stack'), width = 220) {
  const clip = `${id}-clip`
  let x = 0
  const rects = rows
    .filter(r => r.tokens > 0 && max > 0)
    .map(r => {
      const w = Math.min(width - x, (r.tokens / max) * width)
      if (w <= 0) return ''
      const rect = `<rect class="${r.cls}" x="${x.toFixed(1)}" y="0" width="${Math.max(1, w).toFixed(1)}" height="12"${colors[r.cls]?.[2] === undefined ? '' : ` fill-opacity="${colors[r.cls][2]}"`}/>`
      x += w

      return rect
    })
    .join('')
  const dark = Object.entries(colors).map(([cls, c]) => `#${id} .${cls}{fill:${c[0]}}`).join('')
  const light = Object.entries(colors).map(([cls, c]) => `#${id} .${cls}{fill:${c[1]}}`).join('')
  const style = `<style>${dark}${light === dark ? '' : `@media (prefers-color-scheme: light){${light}}`}</style>`

  return `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" width="${width}" height="12" viewBox="0 0 ${width} 12">${style}<clipPath id="${clip}"><rect width="${width}" height="12" rx="6"/></clipPath><rect class="track" width="${width}" height="12" rx="6" fill-opacity="0.2"/><g clip-path="url(#${clip})">${rects}</g></svg>`
}

/** A small square in one colour pair, for a legend row. */
export function squareSvg(dark, light, opacity = 1, id = svgId('facet-sq')) {
  const style = `<style>#${id} .s{fill:${dark}}${light === dark ? '' : `@media (prefers-color-scheme: light){#${id} .s{fill:${light}}}`}</style>`

  return `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" width="10" height="10" viewBox="0 0 10 10">${style}<rect class="s" width="10" height="10" rx="2"${opacity === 1 ? '' : ` fill-opacity="${opacity}"`}/></svg>`
}

/** A ring for the cache hit rate: the higher the better, so green from 60. */
export function hitRingSvg(percent, ink, id = svgId('facet-hit')) {
  const p = Math.max(0, Math.min(100, percent ?? 0))
  const r = 14
  const c = 2 * Math.PI * r
  const pick = k => (p >= 60 ? k.good : p >= 30 ? k.mid : k.bad)

  return `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" width="36" height="36" viewBox="0 0 36 36" fill="none">${inkStyle(id, ink, { t: ['stroke', k => k.track], v: ['stroke', pick] })}<circle class="t" cx="18" cy="18" r="${r}" stroke-opacity="0.3" stroke-width="4"/><circle class="v" cx="18" cy="18" r="${r}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${((p / 100) * c).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 18 18)"/></svg>`
}

/** A sparkline of the latest samples, scaled to its own range, in the look's accent. */
export function sparkSvg(values, ink, width = 160, height = 28, id = svgId('facet-spark')) {
  const style = inkStyle(id, ink, { t: ['stroke', k => k.track], v: ['stroke', k => k.accent] })

  if (values.length < 2) {
    return `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${style}<line class="t" x1="0" y1="${height - 1}" x2="${width}" y2="${height - 1}" stroke-opacity="0.3"/></svg>`
  }
  const max = Math.max(...values, 1)
  const step = width / (values.length - 1)
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${(height - 2 - (v / max) * (height - 4)).toFixed(1)}`).join(' ')

  return `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">${style}<polyline class="v" points="${points}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}

/** A look's mini swatch: canvas, sidebar, a message bubble and the accent. Its own mode's colours. */
export function swatchSvg(mode) {
  const a = mode.gray.anchors
  const canvas = a['surface-0']
  const side = a['surface-1'] ?? a['surface-0']
  const edge = a['text-muted'] ?? a['text-primary']

  return `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="26" viewBox="0 0 44 26"><rect width="44" height="26" rx="5" fill="${canvas}" stroke="${edge}" stroke-opacity="0.35"/><rect x="0" y="0" width="12" height="26" rx="5" fill="${side}"/><rect x="17" y="5" width="20" height="7" rx="3.5" fill="${mode.bubble}"/><circle cx="21" cy="19" r="3" fill="${mode.roles.accent}"/><rect x="27" y="17.5" width="10" height="3" rx="1.5" fill="${a['text-primary']}" fill-opacity="0.5"/></svg>`
}

/**
 * The context breakdown's colours by category id: [ink role, opacity]. `free` and the
 * buffers read as track; an id this build does not know falls to the muted track.
 */
const CATEGORY_TONES = {
  system_prompt: ['accent', 1],
  system_tools: ['accent', 0.55],
  mcp_tools: ['pro', 1],
  mcp_instructions: ['pro', 0.55],
  custom_agents: ['bad', 0.8],
  memory_files: ['good', 1],
  skills: ['good', 0.55],
  messages: ['mid', 1],
  autocompact_buffer: ['track', 0.55],
  compact_buffer: ['track', 0.55],
  free_space: ['track', 0.2],
}

/**
 * The breakdown's rows to draw: deferred schemas (outside the window) left out, free space
 * last. Each row gets a class `c<n>` and its colour pair and opacity.
 */
export function breakdownRows(categories, ink) {
  const kept = (categories ?? []).filter(c => c.kind !== 'deferred' && c.tokens > 0)
  const ordered = [...kept.filter(c => c.kind === 'used'), ...kept.filter(c => c.kind === 'buffer'), ...kept.filter(c => c.kind === 'free')]
  const colors = { track: [ink.dark.track, ink.light.track] }
  const rows = ordered.map((c, n) => {
    const [role, opacity] = CATEGORY_TONES[c.id ?? ''] ?? (c.kind === 'free' ? ['track', 0.2] : c.kind === 'buffer' ? ['track', 0.55] : ['track', 0.8])
    const cls = `c${n}`
    colors[cls] = [ink.dark[role], ink.light[role], opacity]

    return { cls, name: c.name, tokens: c.tokens, kind: c.kind, dark: ink.dark[role], light: ink.light[role], opacity }
  })

  return { rows, colors }
}
