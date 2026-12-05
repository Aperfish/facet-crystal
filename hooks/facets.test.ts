// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (message bubble, surfaces and keycaps from style.css)
// Modified 2026-12-05: new file; the faceted style stays within ThemeStyle's limits and
// above the 3:1 contrast floor in every look, bubble style, corner preset and accent tone.
// @ts-nocheck: the checks walk the style as plain data.
import type { ThemeStyle } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { BUBBLE_STYLES, CHAMFERS, facetStyle } from './facets.js'
import { makeColors } from './make-colors.js'
import { ACCENT_TONES, CORNER_PRESETS, MODES } from './palettes.js'

const SCHEMES = ['dark', 'light', 'auto'] as const
const PALETTES = ['obsidian', 'warm'] as const
const CORNERS = Object.keys(CORNER_PRESETS)
const ACCENTS = Object.keys(ACCENT_TONES)

function* every() {
  for (const scheme of SCHEMES)
    for (const palette of PALETTES)
      for (const corner of CORNERS)
        for (const bubble of BUBBLE_STYLES)
          for (const accent of ACCENTS) yield { scheme, palette, corner, bubble, accent }
}

/** Leaf values, as the engine counts a style's size. */
function countValues(value: unknown): number {
  if (Array.isArray(value)) return value.reduce((n, v) => n + countValues(v), 0)
  if (value !== null && typeof value === 'object') return Object.values(value).reduce((n: number, v) => n + countValues(v), 0)

  return 1
}

function vectorsOf(style: ThemeStyle) {
  return [style.UserMessage, style.ToolUse].map(rule => (rule as any).fill.vector)
}

const PATH_DATA = /^(?:[MmLlHhVvCcSsQqTtAaZz]|-?\d+(?:\.\d+)?|[\s,])+$/
const TOKENS = new Set(['bg-user-message', 'border', 'bg-accent', 'surface-1', 'text-secondary'])
const RAW = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/

test('every combination stays within the style limits and the documented ranges', () => {
  let most = { values: 0, chars: 0, d: 0, paths: 0 }

  for (const options of every()) {
    const style = facetStyle(options)
    const values = countValues(style)
    const chars = JSON.stringify(style).length
    expect(values).toBeLessThanOrEqual(1500)
    expect(chars).toBeLessThanOrEqual(65536)

    for (const vector of vectorsOf(style)) {
      const [w, h] = vector.viewBox
      for (const side of [w, h]) {
        expect(side).toBeGreaterThanOrEqual(1)
        expect(side).toBeLessThanOrEqual(256)
      }
      // The slice is 48 points at most, and the corners leave the edges something to stretch.
      expect(vector.slice).toBeLessThanOrEqual(48)
      expect(2 * vector.slice).toBeLessThan(Math.min(w, h))
      expect(vector.paths.length).toBeGreaterThanOrEqual(1)
      expect(vector.paths.length).toBeLessThanOrEqual(64)
      for (const p of vector.paths) {
        expect(p.d.length).toBeLessThanOrEqual(16384)
        if (p.strokeWidth !== undefined) {
          expect(p.strokeWidth).toBeGreaterThanOrEqual(0.1)
          expect(p.strokeWidth).toBeLessThanOrEqual(64)
        }
        most.d = Math.max(most.d, p.d.length)
      }
      most.paths = Math.max(most.paths, vector.paths.length)
    }

    for (const rule of [style.UserMessage, style.ToolUse] as any[]) {
      const { x = 0, y = 0, blur = 0 } = rule.shadow
      for (const v of [x, y]) expect(Math.abs(v)).toBeLessThanOrEqual(16)
      expect(blur).toBeLessThanOrEqual(32)
      for (const key of ['paddingX', 'paddingY']) {
        expect(rule[key]).toBeGreaterThanOrEqual(0)
        expect(rule[key]).toBeLessThanOrEqual(48)
      }
    }
    most = { ...most, values: Math.max(most.values, values), chars: Math.max(most.chars, chars) }
  }

  console.log(`facets: at most ${most.values} values, ${most.chars} chars, ${most.paths} paths, ${most.d} chars in one d`)
})

test('path data is path commands and numbers alone, and every color is a token or a raw hex', () => {
  for (const options of every()) {
    for (const vector of vectorsOf(facetStyle(options))) {
      for (const p of vector.paths) {
        expect(PATH_DATA.test(p.d)).toBe(true)
        expect(p.d.startsWith('M')).toBe(true)
        for (const n of p.d.match(/-?\d+(?:\.\d+)?/g) ?? []) expect(Math.abs(Number(n))).toBeLessThan(1_000_000)
        expect(TOKENS.has(p.color) || RAW.test(p.color)).toBe(true)
      }
    }
  }
})

test('the type rhythm and the reply stay as they were', () => {
  const style = facetStyle({ scheme: 'dark', palette: 'obsidian' })
  expect(style.Text).toEqual({ lineHeight: 24 })
  expect(style.Heading).toEqual({ fontWeight: 'semibold', letterSpacing: -0.2 })
  expect(style.AssistantMessage).toEqual({ lineHeight: 25, letterSpacing: 0.1 })
  expect(style.UserMessage.paddingX).toBe(15)
  expect(style.UserMessage.paddingY).toBe(10)
  expect(style.UserMessage.backgroundColor).toBe('bg-user-message')
  expect(style.ToolUse.color).toBe('text-secondary')
  expect(style.ToolUse.backgroundColor).toBe('surface-1')
})

test('classic, prism and aura differ, and prism carries the spectrum', () => {
  for (const scheme of SCHEMES) {
    const [classic, prism, aura] = BUBBLE_STYLES.map(bubble => JSON.stringify(facetStyle({ scheme, palette: 'warm', bubble }).UserMessage))
    expect(new Set([classic, prism, aura]).size).toBe(3)
    expect(prism).toContain('#9b72cb')
    expect(classic).not.toContain('#9b72cb')
  }
  // aura glows in the accent; classic keeps the plain smoke shadow.
  const aura = facetStyle({ scheme: 'dark', palette: 'warm', bubble: 'aura' }).UserMessage
  expect(aura.shadow.color.startsWith(MODES.warmCharcoal.roles.accent)).toBe(true)
  expect(facetStyle({ scheme: 'dark', palette: 'warm' }).UserMessage.shadow.color).toBe('#00000059')
  // An unknown bubble name falls back to classic.
  expect(facetStyle({ scheme: 'dark', palette: 'warm', bubble: 'nope' })).toEqual(facetStyle({ scheme: 'dark', palette: 'warm', bubble: 'classic' }))
})

test('the corner preset sets the chamfer of the bubble and the tool row', () => {
  const body = (corner: string) => {
    const style = facetStyle({ scheme: 'dark', palette: 'obsidian', corner })
    const [user, tool] = vectorsOf(style)

    return { user: user.paths[0].d, tool: tool.paths[0].d, userSlice: user.slice, toolSlice: tool.slice }
  }
  const [sharp, balanced, soft] = ['sharp', 'balanced', 'soft'].map(body)
  expect(new Set([sharp.user, balanced.user, soft.user]).size).toBe(3)
  expect(new Set([sharp.tool, balanced.tool, soft.tool]).size).toBe(3)
  expect(sharp.userSlice).toBeLessThan(balanced.userSlice)
  expect(balanced.userSlice).toBeLessThan(soft.userSlice)
  // The body starts at the chamfer: M c 0.
  for (const [name, b] of [['sharp', sharp], ['balanced', balanced], ['soft', soft]] as const) {
    expect(b.user.startsWith(`M${CHAMFERS[name].bubble} 0L`)).toBe(true)
    expect(b.tool.startsWith(`M${CHAMFERS[name].toolRow} 0L`)).toBe(true)
  }
})

// --- Contrast: resolve the tokens as the design system does, blend each fill color over the
// opaque body, and keep the words at 3:1 or more on every color they could sit on.

type Rgba = [number, number, number, number]

function parse(hex: string): Rgba {
  const n = (i: number) => parseInt(hex.slice(i, i + 2), 16)

  return [n(1), n(3), n(5), hex.length === 9 ? n(7) / 255 : 1]
}

function over([r, g, b, a]: Rgba, [R, G, B]: Rgba): Rgba {
  return [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a), 1]
}

function luminance([r, g, b]: Rgba): number {
  const c = (v: number) => {
    const s = v / 255

    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }

  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b)
}

function contrast(a: Rgba, b: Rgba): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)

  return (x + 0.05) / (y + 0.05)
}

const LOOK_MODES = {
  obsidian: { dark: 'obsidianDark', light: 'daylightCrystal' },
  warm: { dark: 'warmCharcoal', light: 'warmAlabaster' },
} as const

const resolvers = new Map<string, (color: string) => Rgba>()

/** One resolver per mode and accent: building a palette is the slow part. */
function resolverFor(modeName: keyof typeof MODES, isDark: boolean, accent: string) {
  const key = `${modeName}/${accent}`
  if (!resolvers.has(key)) resolvers.set(key, resolver(modeName, isDark, accent))

  return resolvers.get(key)!
}

/** The few tokens the style names, per mode, from make-colors' own table. */
function resolver(modeName: keyof typeof MODES, isDark: boolean, accent: string) {
  const mode = MODES[modeName]
  const tone = ACCENT_TONES[accent][isDark ? 'dark' : 'light']
  const s = isDark ? 'dark' : 'light'
  const { theme } = makeColors({ label: modeName, only: s, [s]: { gray: mode.gray, roles: { ...mode.roles, accent: tone ?? mode.roles.accent } } })
  const i = theme.inputs[s]
  const withAlpha = (hex: string, a: number): Rgba => [...parse(hex).slice(0, 3), a] as Rgba
  const table: Record<string, Rgba> = {
    'bg-user-message': parse(mode.bubble),
    border: withAlpha(isDark ? i['gray-0'] : i['gray-900'], 0.1),
    'bg-accent': withAlpha(i['role-accent-450'], 0.12),
    'surface-1': parse(isDark ? i['gray-850'] : i['gray-10']),
    'text-primary': parse(mode.gray.anchors['text-primary']),
    'text-secondary': parse(mode.gray.anchors['text-secondary'] ?? mode.gray.anchors['text-primary']),
  }

  return (color: string): Rgba => table[color] ?? parse(color)
}

test('the words keep 3:1 on every fill color in Obsidian Dark, Warm Charcoal, Daylight Crystal and Warm Alabaster', () => {
  const worst: Record<string, number> = {}

  for (const options of every()) {
    const style = facetStyle(options)
    const modes = options.scheme === 'auto' ? ['dark', 'light'] : [options.scheme]

    for (const m of modes) {
      const modeName = LOOK_MODES[options.palette][m]
      const resolve = resolverFor(modeName, m === 'dark', options.accent)

      for (const [rule, words] of [[style.UserMessage, 'text-primary'], [style.ToolUse, 'text-secondary']] as const) {
        const [body, ...rest] = rule.fill.vector.paths
        const ground = resolve(body.color)
        // The body is opaque, so the bubble reads over any backdrop.
        expect(ground[3]).toBe(1)
        const text = resolve(rule.color ?? words)
        for (const p of [body, ...rest]) {
          const ratio = contrast(text, over(resolve(p.color), ground))
          expect(ratio).toBeGreaterThanOrEqual(3)
          worst[modeName] = Math.min(worst[modeName] ?? Infinity, ratio)
        }
      }
    }
  }

  console.log(`facets worst contrast: ${Object.entries(worst).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}`)
})

test('border-accent would fail the floor, which is why the accent strokes are raw and translucent', () => {
  // A record of the reason, not a rule the style relies on: border-accent is accent-250 on dark,
  // within 3:1 of the words.
  const { theme } = makeColors({ label: 'x', only: 'dark', dark: { gray: MODES.obsidianDark.gray, roles: MODES.obsidianDark.roles } })
  const ratio = contrast(parse(theme.inputs.dark['role-accent-250']), parse(MODES.obsidianDark.gray.anchors['text-primary']))
  expect(ratio).toBeLessThan(3)
})
