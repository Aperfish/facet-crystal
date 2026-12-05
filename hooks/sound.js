// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (the crystal and prism design the cues are voiced after)
// Modified 2026-12-04: new file; quiet crystal chime cues for the desktop app's theme
// sound, off unless the person runs `/facet sound on`. Facet's own; Prism has no sound.
// Modified 2026-12-05: an optional, very soft tool cue, kept apart from CHIMES.

/** Short glass-bell cues, soft and high, with a little room. No ambience; the tool cue is opt-in (below). */
export const CHIMES = {
  cues: {
    // A single high glint as a message goes out.
    send: { layers: [{ wave: 'bell', notes: ['A6'], gain: 0.08, attack: 0.004, release: 0.45 }], reverb: 0.2 },
    // Two rising notes, a fifth apart, as the turn ends.
    done: {
      layers: [{ wave: 'bell', notes: ['E6', 'B6'], step: 0.09, gain: 0.12, attack: 0.004, release: 1.1 }],
      reverb: 0.3,
    },
    // A softer pair, asking for a look.
    ask: { layers: [{ wave: 'bell', notes: ['B5', 'E6'], step: 0.12, gain: 0.1, release: 0.9 }], reverb: 0.25 },
    // A low falling tone for an error, never harsh.
    error: {
      layers: [{ wave: 'triangle', notes: ['E4'], glide: -3, gain: 0.08, attack: 0.01, release: 0.6, filter: { type: 'lowpass', hz: 1800 } }],
    },
    // Three quick facets settling when the context is compacted.
    compact: { layers: [{ wave: 'bell', notes: ['C6', 'G6', 'C7'], step: 0.07, gain: 0.08, release: 0.8 }], reverb: 0.3 },
    // A click on the bare backdrop: one note of a pentatonic run, left to right.
    click: { layers: [{ wave: 'bell', notes: ['C6', 'D6', 'E6', 'G6', 'A6', 'C7'], gain: 0.06, release: 0.6 }], reverb: 0.2 },
  },
}

/**
 * A tool call starting: a single tick of glass, very soft and short, since calls come
 * often. Not in CHIMES: the person turns it on apart (`/facet sound tool on`).
 */
export const TOOL_CUE = { layers: [{ wave: 'bell', notes: ['E7'], gain: 0.035, attack: 0.002, release: 0.08 }] }

/** CHIMES with the tool cue added. */
export const CHIMES_WITH_TOOL = { ...CHIMES, cues: { ...CHIMES.cues, tool: TOOL_CUE } }
