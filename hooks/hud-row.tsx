// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (original composer HUD and context vial, usage-core.js)
// Modified 2026-12-04: Prism's telemetry as four text groups (speed, tokens, context, quota)
// drawn in the SessionMode site, on the desktop prompt footer's own row.
// Modified 2026-12-05: replace color lightning emoji with monochrome wave glyph and drop the
// second footer button row so only the telemetry status line sits under the composer.
// Modified 2026-12-05: time to first token beside tok/s (after the MIT-licensed CCometixLine).
// Modified 2026-12-05: the context and quota groups left to the usage pane, at the user's
// request; speed and tokens laid out compact on the footer's own row, as the status line,
// so both fit beside the model and effort.
// Modified 2026-12-05: the figures centered under the message box, the app's "facet" tag left
// at the footer's left edge: padded with em spaces measured against the viewport's columns,
// held at either end by a faint middle dot, as Desktop trims a status line's outer spaces.
// Modified 2026-12-06: the wave and the token glyph ahead of the two groups become middle dots.
// Modified 2026-12-06: text in the language chosen with /facet lang (hooks/i18n.js).
// Modified 2026-12-15: the desktop footer now caps the status slot and cuts it with "…": the
// centering padding is gone, and figures drop by rank (first token, cache hit, speed) to fit.

import { atom, read } from 'claude-code'
import type { Register } from 'claude-code'

import type { Parts, Telemetry } from '../types'
import { EMPTY_TELEMETRY, formatTokens } from './hud.js'
import { DEFAULT_PET_MODE } from './pet-mode.js'
import { tr } from './i18n.js'

const telemetry = atom({ plugin: 'facet', key: 'telemetry' } as const, EMPTY_TELEMETRY)
const parts = atom({ plugin: 'facet', key: 'parts' } as const, {
  hud: true,
  pets: true,
  spinner: true,
  fold: true,
  toolrows: true,
  pet: DEFAULT_PET_MODE,
} satisfies Parts)

/** Between the speed and token groups: the same middle dot as inside them. */
export const GROUP_GAP = ' · '

/** One figure of the line; `rank` orders what goes first when the footer is short of room. */
type Figure = { key: string; text: string; rank: number }

/** Prism's speed and token figures, in the order they are drawn. */
export function figures(t: Telemetry): Figure[] {
  const all: Figure[] = [{ key: 'steps', text: tr('{turns}轮 {steps}步', { turns: t.turns, steps: t.steps }), rank: 0 }]
  if (t.tps !== null) all.push({ key: 'tps', text: `${Math.round(t.tps)} tok/s`, rank: 3 })
  if (t.ttft !== undefined && t.ttft !== null) all.push({ key: 'ttft', text: tr('首字 {s}s', { s: (t.ttft / 1000).toFixed(1) }), rank: 1 })
  all.push({ key: 'tokens', text: formatTokens(t.tokens), rank: 0 })
  if (t.inputTotal > 0) all.push({ key: 'hit', text: tr('命中 {p}%', { p: Math.round((t.cacheRead / t.inputTotal) * 100) }), rank: 2 })

  return all
}

/** About how many pixels `text` draws across in the footer's face, as measured before 2026-12-15. */
export function widthOf(text: string): number {
  let px = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if ((code >= 0x3000 && code <= 0x9fff) || (code >= 0xff00 && code <= 0xffef)) px += 13
    else if (ch === '%') px += 10
    else if (ch === ' ' || ch === '·' || ch === '.') px += 3.6
    else if (ch >= '0' && ch <= '9') px += 7.2
    else if (ch === '/') px += 4.5
    else px += 6.5
  }

  return px * 1.06
}

/** One cell of the desktop footer's viewport, in CSS pixels (a 768 px message box is 107 cells). */
const CELL_PX = 7.18
/**
 * Since the update of 2026-12-15 the footer holds the folder and environment at its left and caps
 * the status slot near 283 px, the app's "facet" tag inside it, then cuts the rest with "…".
 * Measured on screen, the figures after the tag have about 250 px; `widthOf` runs close to that
 * face but a little narrow on digits and CJK, so they are held to 225 of its pixels.
 */
const FIGURES_MAX = 225
/** The rest of the row in a narrow window: folder and environment, tag, model and effort. */
const ROW_TAKEN = 330

/** What the figures may take across a footer `columns` cells wide; no width told, no limit. */
export function budgetFor(columns: number | undefined): number {
  if (columns === undefined || !Number.isFinite(columns)) return Infinity
  return Math.min(FIGURES_MAX, columns * CELL_PX - ROW_TAKEN)
}

/**
 * The figures on one line, within `budget` pixels: where they do not fit, the time to first token
 * goes first, then the cache hit, then the speed; turns, steps and tokens always stay.
 */
export function statusLine(t: Telemetry, budget = Infinity): string {
  const all = figures(t)
  let line = ''
  for (const drop of [0, 1, 2, 3]) {
    line = all.filter(f => f.rank === 0 || f.rank > drop).map(f => f.text).join(GROUP_GAP)
    if (widthOf(line) <= budget) return line
  }

  return line
}

/** The status line last pinned, so a redraw with the same figures pins nothing. */
let shownLine: string | undefined

export const register: Register = on => {
  // The figures as this plugin's status line, in the footer's slot beside the model and effort,
  // the app's dim "facet" tag ahead of it. The footer redraws this site as the figures change, so
  // the line follows; the mode strip itself stays the engine's.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    if (e.surface !== 'desktop') {
      return next(e)
    }
    const line = (await read($, parts)).hud ? statusLine(await read($, telemetry), budgetFor(e.viewport?.columns)) : undefined

    if (line !== shownLine) {
      shownLine = line
      $.ui.status(line)
    }

    return next(e)
  })
}
