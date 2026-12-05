// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (original composer HUD, usage-core.js)
// Modified 2026-12-04: new file, the telemetry row's small line icons (speed,
// tokens, quota) redrawn as pure-vector SVGs.

/** The dim stroke the icons share, readable on the light and the dark ground. */
const INK = '#8a8a98'

function icon(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
}

/** A speedometer: turns, steps and tok/s. */
export const GAUGE_SVG = icon(
  '<path d="M3 12 A6 6 0 1 1 13 12"/><path d="M8 8.7 L10.8 6"/><circle cx="8" cy="8.7" r="0.9" fill="' + INK + '"/>',
)

/** A stacked cylinder: tokens and the cache hit rate. */
export const DATABASE_SVG = icon(
  '<ellipse cx="8" cy="4" rx="5" ry="2"/><path d="M3 4 V12 A5 2 0 0 0 13 12 V4"/><path d="M3 8 A5 2 0 0 0 13 8"/>',
)

/** A clock: the 5h and weekly quota. */
export const CLOCK_SVG = icon('<circle cx="8" cy="8" r="6"/><path d="M8 4.6 V8 L10.4 9.5"/>')
