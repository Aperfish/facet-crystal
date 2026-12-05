// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (conversation aura states from conv-aura.js; the crystal
// run indicator and spectrum from style.css)
// Modified 2026-12-04: new file; the shader backdrop's values from the turn's state,
// and the crystal run indicator's color and tempo per spinner mode.
// Modified 2026-12-05: scheme, rim tone, aura strength and event pulses as values.
// Modified 2026-12-05: start and longDone pulse kinds (a surge as a reply starts, an echo
// wave when a long task finishes) and finishKind to pick done, longDone or error.

import { SPECTRUM } from './hud.js'

/** The rim tones `/facet rim` takes, in the order backdrop-shader.ts blends them. */
export const RIM_TONES = ['default', 'warm', 'cobalt', 'iris', 'amber', 'mono']

/**
 * What each pulse kind is, as the shader reads `kind`. start: an upward prismatic surge as a
 * reply starts. longDone: done's glow plus an echo wave from the bottom centre, for a long task.
 */
export const PULSE_KINDS = { error: 1, done: 2, ask: 3, start: 4, longDone: 5 }

/** A turn at least this long finishes with the longDone echo instead of a plain done. */
export const LONG_TURN_MS = 15_000

/** The pulse for a finished turn: an error, a long task's echo, or a plain done. */
export function finishKind({ failed, durationMs }) {
  if (failed) return PULSE_KINDS.error

  return durationMs >= LONG_TURN_MS ? PULSE_KINDS.longDone : PULSE_KINDS.done
}

/** The Backdrop shader's values, each within the range backdrop-shader.ts declares. */
export function shaderValues({ palette, scheme, phase, tools, contextPercent, rimTone, aura, pulse }) {
  const work = phase === 'working' ? (tools > 0 ? 2 : 1) : phase === 'compacting' ? 1 : 0
  const context = contextPercent === null || contextPercent === undefined ? 0 : contextPercent / 100
  const tone = RIM_TONES.indexOf(rimTone)

  return {
    palette: palette === 'warm' ? 1 : 0,
    scheme: scheme === 'dark' ? 1 : scheme === 'light' ? 2 : 0,
    work,
    context: Math.min(1, Math.max(0, context)),
    rimTone: tone < 0 ? 0 : tone,
    aura: Math.min(1, Math.max(0, aura)),
    // The counter wraps below the range's top; the shader ignores a step back.
    pulse: pulse.n % 1000,
    kind: Math.min(5, Math.max(0, pulse.kind)),
  }
}

/**
 * Per spinner mode: which spectrum stop leads, and one turn's seconds. Thinking turns
 * slowly in iris, a request quickly in cobalt, a reply at Prism's pace, tools in amber.
 */
const TEMPO = {
  thinking: { lead: 1, turn: 4.2 },
  requesting: { lead: 0, turn: 1.6 },
  responding: { lead: 0, turn: 2.8 },
  'tool-input': { lead: 3, turn: 2.0 },
  'tool-use': { lead: 3, turn: 2.0 },
}

export function spinnerTempo(mode) {
  return TEMPO[mode] ?? TEMPO.responding
}

/** Prism's turning crystal, its facets led by the mode's color, at the mode's tempo. */
export function crystalFor(palette, mode) {
  const spectrum = SPECTRUM[palette] ?? SPECTRUM.obsidian
  const { lead, turn } = spinnerTempo(mode)
  const [c0, c1, c2, c3] = [0, 1, 2, 3].map(i => spectrum[(lead + i) % 4])

  return `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" data-mode="${mode}">
<style>
.gem { transform-origin: 9px 9px; animation: turn ${turn}s linear infinite; }
.glint { animation: glint ${turn}s ease-in-out infinite; }
@keyframes turn { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes glint { 0%, 100% { opacity: 0.25; } 50% { opacity: 0.9; } }
</style>
<g class="gem">
<polygon points="9,1 15,6 9,9" fill="${c0}"/>
<polygon points="15,6 15,12 9,9" fill="${c1}"/>
<polygon points="15,12 9,17 9,9" fill="${c2}"/>
<polygon points="9,17 3,12 9,9" fill="${c3}"/>
<polygon points="3,12 3,6 9,9" fill="${c1}"/>
<polygon points="3,6 9,1 9,9" fill="${c0}"/>
<polygon class="glint" points="9,1 15,6 9,9 3,6" fill="#ffffff" opacity="0.5"/>
</g>
</svg>`
}
