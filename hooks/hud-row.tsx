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

/** Between the two groups: two em spaces, which a line of text keeps where plain spaces fold. */
export const GROUP_GAP = '  '

/** Prism's speed and token figures as two groups, each led by a middle dot. */
export function groups(t: Telemetry): { key: string; text: string }[] {
  const speed = [tr('{turns}轮 {steps}步', { turns: t.turns, steps: t.steps })]
  if (t.tps !== null) speed.push(`${Math.round(t.tps)} tok/s`)
  if (t.ttft !== undefined && t.ttft !== null) speed.push(tr('首字 {s}s', { s: (t.ttft / 1000).toFixed(1) }))
  const tokens = [formatTokens(t.tokens)]
  if (t.inputTotal > 0) tokens.push(tr('命中 {p}%', { p: Math.round((t.cacheRead / t.inputTotal) * 100) }))

  return [
    { key: 'speed', text: `· ${speed.join(' · ')}` },
    { key: 'tokens', text: `· ${tokens.join(' · ')}` },
  ]
}

/** The two groups on one line. */
export function statusLine(t: Telemetry): string {
  return groups(t)
    .map(g => g.text)
    .join(GROUP_GAP)
}

/** An em space, about 1.8 of the viewport's cells; a line keeps it where plain spaces fold. */
const EM = ' '
/**
 * A middle dot at each end. Desktop trims a status line's outer spaces and draws every invisible
 * character (a word joiner, a zero-width space, a braille blank) as a visible mark, so a faint
 * dot is what keeps the padding.
 */
const END = '·'
/** One cell of the desktop footer's viewport, in CSS pixels (a 768 px message box is 107 cells). */
const CELL_PX = 7.18
/** Measured off the footer: its left inset, the app's "facet" tag, and the model and effort at right. */
const FOOTER_INSET = 5.7
const TAG = 3.6
const RIGHT_BLOCK = 25.6
const EM_CELLS = 13 / CELL_PX

/** About how many cells `text` draws across in the footer's 13 px face. */
export function cellsOf(text: string): number {
  let px = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if ((code >= 0x3000 && code <= 0x9fff) || (code >= 0xff00 && code <= 0xffef) || ch === EM) px += 13
    else if (ch === '%') px += 10
    else if (ch === ' ' || ch === '·' || ch === '.') px += 3.6
    else if (ch >= '0' && ch <= '9') px += 7.2
    else if (ch === '/') px += 4.5
    else px += 6.5
  }
  // The table runs about 6% narrow against the footer as drawn.
  return (px * 1.06) / CELL_PX
}

/**
 * The line padded so its figures sit centered under a message box `columns` cells wide, with
 * the app's "facet" tag pushed to the footer's left edge. Where the footer has no room to spare,
 * the line as it is.
 */
export function centeredLine(line: string, columns: number | undefined): string {
  if (columns === undefined || !Number.isFinite(columns)) return line
  const figures = cellsOf(line)
  // Where the figures start when centered, counted from the end of the tag.
  const lead = (columns - figures) / 2 - FOOTER_INSET - TAG
  // What the status slot has free beside the figures, before the model and effort.
  const room = columns - FOOTER_INSET - RIGHT_BLOCK - TAG - figures
  if (lead < EM_CELLS || room < EM_CELLS) return line
  // One em more at each end than the measure gives: checked on screen, where the figures sat
  // centered with a mark of about an em at either end; the dot and the extra em stand in for it.
  const after = Math.max(0, Math.floor((room - (Math.floor(Math.min(lead, room) / EM_CELLS) + 1) * EM_CELLS) / EM_CELLS)) + 1
  // The footer packs its row to the right, so an em before the figures moves only the tag:
  // one more than the centering takes, to bring "facet" to the footer's left edge.
  const before = Math.floor(Math.min(lead, room) / EM_CELLS) + 2

  return `${END}${EM.repeat(before)}${line}${EM.repeat(after)}${END}`
}

/** The status line last pinned, so a redraw with the same figures pins nothing. */
let shownLine: string | undefined

export const register: Register = on => {
  // The figures as this plugin's status line: the footer's left slot, on the row of the
  // model and effort, centered under the message box by padding. The app sets a dim "facet"
  // ahead of it, which no call removes; the padding pushes it to the footer's left edge. The footer redraws this site as the figures change, so the line follows; the
  // mode strip itself stays the engine's.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    if (e.surface !== 'desktop') {
      return next(e)
    }
    const line = (await read($, parts)).hud ? centeredLine(statusLine(await read($, telemetry)), e.viewport?.columns) : undefined

    if (line !== shownLine) {
      shownLine = line
      $.ui.status(line)
    }

    return next(e)
  })
}
