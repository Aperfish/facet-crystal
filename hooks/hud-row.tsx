// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (original composer HUD and context vial, usage-core.js)
// Modified 2026-12-05: use Facet's redistributable companions as the fallback.
// Modified 2026-12-04: Prism's telemetry as four text groups (speed, tokens, context, quota)
// drawn in the SessionMode site, on the desktop prompt footer's own row.
// Modified 2026-12-05: replace color lightning emoji with monochrome wave glyph and drop the
// second footer button row so only the telemetry status line sits under the composer.
// Modified 2026-12-05: time to first token beside tok/s (after the MIT-licensed CCometixLine).
// Modified 2026-12-05: the context and quota groups left to the usage pane, at the user's
// request; speed and tokens laid out compact on the footer's own row, as the status line,
// so both fit beside the model and effort.

import { atom, read } from 'claude-code'
import type { Register } from 'claude-code'

import type { Parts, Telemetry } from '../types'
import { EMPTY_TELEMETRY, formatTokens } from './hud.js'

const telemetry = atom({ plugin: 'facet', key: 'telemetry' } as const, EMPTY_TELEMETRY)
const parts = atom({ plugin: 'facet', key: 'parts' } as const, {
  hud: true,
  pets: true,
  spinner: true,
  pet: 'duo',
} as Parts)

/** Between the two groups: two em spaces, which a line of text keeps where plain spaces fold. */
export const GROUP_GAP = '  '

/** Prism's speed and token figures as two groups, each led by one glyph that any font draws. */
export function groups(t: Telemetry): { key: string; text: string }[] {
  const speed = [`${t.turns}轮 ${t.steps}步`]
  if (t.tps !== null) speed.push(`${Math.round(t.tps)} tok/s`)
  if (t.ttft !== undefined && t.ttft !== null) speed.push(`首字 ${(t.ttft / 1000).toFixed(1)}s`)
  const tokens = [formatTokens(t.tokens)]
  if (t.inputTotal > 0) tokens.push(`命中 ${Math.round((t.cacheRead / t.inputTotal) * 100)}%`)

  return [
    { key: 'speed', text: `∿ ${speed.join(' · ')}` },
    { key: 'tokens', text: `⛁ ${tokens.join(' · ')}` },
  ]
}

/** The two groups on one line. */
export function statusLine(t: Telemetry): string {
  return groups(t)
    .map(g => g.text)
    .join(GROUP_GAP)
}

/** The status line last pinned, so a redraw with the same figures pins nothing. */
let shownLine: string | undefined

export const register: Register = on => {
  // The figures as this plugin's status line: the footer's left slot, on the row of the
  // model and effort, left-aligned. The app sets a dim "facet" ahead of it, which no call
  // removes. The footer redraws this site as the figures change, so the line follows; the
  // mode strip itself stays the engine's.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    if (e.surface !== 'desktop') {
      return next(e)
    }
    const line = (await read($, parts)).hud ? statusLine(await read($, telemetry)) : undefined

    if (line !== shownLine) {
      shownLine = line
      $.ui.status(line)
    }

    return next(e)
  })
}
