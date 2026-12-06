// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (original composer HUD, context vial, prism rim and run indicator)
// Modified 2026-12-04: Prism's telemetry pill (usage-core.js), 512K context vial,
// composer prism rim (prism-rim-canvas.js) and crystal run indicator redrawn as
// small pure-vector SVGs and text helpers for the Claude Code mod API.
// Modified 2026-12-05: speed over streamed time, window pace and reset countdowns, after
// Modified 2026-12-06: text in the language chosen with /facet lang (hooks/i18n.js).
// the MIT-licensed CCometixLine (Haleclipse), claude-pace (Astro-Han) and claude-hud
// (Jarrod Watts) status lines; written anew, no code copied.

import { tr } from './i18n.js'

/** Prism's spectrum per palette: --ag-prism-* (obsidian) and the warm --_rr ramp. */
export const SPECTRUM = {
  obsidian: ['#4285f4', '#9b72cb', '#ea4335', '#fbbc04'],
  warm: ['#8c3f27', '#d97757', '#f0a37e', '#f6bd60'],
}

/** The accent each palette's vial and rim lead with. */
export const ACCENT = { obsidian: '#5cc6fc', warm: '#f0a37e' }

export const EMPTY_TELEMETRY = {
  turns: 0,
  steps: 0,
  tokens: 0,
  cacheRead: 0,
  cacheWrite: 0,
  inputTotal: 0,
  tps: null,
  ttft: null,
  contextPercent: null,
  fiveHour: null,
  weekly: null,
  fiveHourResetsAt: null,
  weeklyResetsAt: null,
}

/** A step that streamed for less than this gives no speed: too short to time. */
export const MIN_STREAM_MS = 100

/**
 * Output tokens per second over the time they streamed, from the first chunk back to the
 * end, so the wait before the first token does not drag the figure down.
 */
export function streamSpeed(output, firstAt, endAt) {
  if (firstAt === undefined || firstAt === null || !(output > 0)) return null
  const ms = endAt - firstAt

  return ms >= MIN_STREAM_MS ? (output * 1000) / ms : null
}

/** The length of each rate-limit window. */
export const WINDOW_LENGTH_MS = { five_hour: 5 * 3_600_000, seven_day: 7 * 86_400_000 }

/**
 * Used percent minus the share of the window gone by: above 0 the quota goes faster than
 * an even pace would last the window, below 0 slower. Null without a usable reset time.
 */
export function paceDelta(percentUsed, resetsAt, now, windowMs) {
  if (resetsAt === undefined || resetsAt === null || !Number.isFinite(resetsAt)) return null
  const left = resetsAt - now
  if (left <= 0 || left > windowMs) return null

  return percentUsed - ((windowMs - left) / windowMs) * 100
}

/** Time left, short: 45m, 2h10m, 3d4h. */
export function formatLeft(ms) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000))
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h${minutes % 60}m`

  return `${Math.floor(hours / 24)}d${hours % 24}h`
}

/** 986 → "986", 12_300 → "12.3K", 87_800_000 → "87.8M". */
export function formatTokens(n) {
  if (n < 1000) return String(Math.round(n))
  if (n < 1_000_000) return `${trim(n / 1000)}K`
  if (n < 1_000_000_000) return `${trim(n / 1_000_000)}M`
  return `${trim(n / 1_000_000_000)}B`
}

function trim(x) {
  return x >= 100 ? String(Math.round(x)) : x.toFixed(1).replace(/\.0$/, '')
}

/** The pill's text segments, in Prism's order and words. */
export function pillSegments(t) {
  const parts = [tr('{turns} 轮 {steps} 步', { turns: t.turns, steps: t.steps })]
  if (t.tps !== null) parts.push(`${Math.round(t.tps)} tok/s`)
  parts.push(`${formatTokens(t.tokens)} tok`)
  if (t.inputTotal > 0) parts.push(tr('缓存命中 {p}%', { p: Math.round((t.cacheRead / t.inputTotal) * 100) }))
  if (t.fiveHour !== null) parts.push(`5h ${Math.round(t.fiveHour)}%`)
  if (t.weekly !== null) parts.push(tr('周 {p}%', { p: Math.round(t.weekly) }))
  return parts
}

/** The context vial: a ring filled to `percent`, amber past 80, coral past 92. */
export function ringSvg(percent, palette) {
  const p = Math.max(0, Math.min(100, percent ?? 0))
  const color = p >= 92 ? '#ea4335' : p >= 80 ? '#f2b84b' : ACCENT[palette] ?? ACCENT.obsidian
  const r = 6
  const c = 2 * Math.PI * r
  const dash = ((p / 100) * c).toFixed(2)

  return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
<circle cx="8" cy="8" r="${r}" fill="none" stroke="#8a8a98" stroke-opacity="0.35" stroke-width="2"/>
<circle cx="8" cy="8" r="${r}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-dasharray="${dash} ${c.toFixed(2)}" transform="rotate(-90 8 8)"/>
</svg>`
}

/**
 * The prism rim that sits on the message box's top edge: a thin spectrum line,
 * still at rest, with a slow light sweeping along it while a turn runs.
 */
export function rimSvg(palette, isWorking) {
  const [c0, c1, c2, c3] = SPECTRUM[palette] ?? SPECTRUM.obsidian
  const sweep = isWorking
    ? `<rect class="sweep" x="-300" y="0" width="300" height="4" fill="url(#facet-rim-sweep)"/>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 4" preserveAspectRatio="none">
<style>
.sweep { animation: sweep 3.2s ease-in-out infinite; }
@keyframes sweep { from { transform: translateX(0); } to { transform: translateX(1300px); } }
</style>
<defs>
<linearGradient id="facet-rim" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="${c0}" stop-opacity="0"/>
<stop offset="0.18" stop-color="${c0}"/>
<stop offset="0.45" stop-color="${c1}"/>
<stop offset="0.72" stop-color="${c2}"/>
<stop offset="0.9" stop-color="${c3}"/>
<stop offset="1" stop-color="${c3}" stop-opacity="0"/>
</linearGradient>
<linearGradient id="facet-rim-sweep" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
<stop offset="0.5" stop-color="#ffffff" stop-opacity="0.85"/>
<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
</linearGradient>
</defs>
<rect x="0" y="1" width="1000" height="2" fill="url(#facet-rim)" opacity="${isWorking ? 0.95 : 0.6}"/>
${sweep}
</svg>`
}

/** The run indicator: a small cut crystal turning slowly, its facets in the spectrum. */
export function crystalSvg(palette) {
  const [c0, c1, c2, c3] = SPECTRUM[palette] ?? SPECTRUM.obsidian

  return `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18">
<style>
.gem { transform-origin: 9px 9px; animation: turn 2.8s linear infinite; }
.glint { animation: glint 2.8s ease-in-out infinite; }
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
