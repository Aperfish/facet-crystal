// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (status-loading-spinner and step-plan-item rings, style.css L18/L68/L632-640)
// Modified 2026-12-05: ported exact Warm Charcoal / Obsidian Dark conic orbit rings, pulsing core stars,
// subagent pill center, amber waiting dot, green check, gray pending dot and red cross states.

export const RING_STATES = ['running', 'waiting', 'done', 'pending', 'error']

export const RING_PALETTES = {
  warm: {
    core: '#191715',
    star: '#fce8dc',
    starGlow: '#f0a37e',
    outerGlow: '#d97757',
    conic: [
      [0, '#8c3f27'],
      [150, '#d97757'],
      [240, '#f0a37e'],
      [315, '#f6bd60'],
      [348, '#fff3ea'],
      [360, '#8c3f27'],
    ],
    warning: '#e5a93b',
    warningBright: '#f6d48a',
    success: '#56a87e',
    successCheck: '#6ec497',
    muted: '#a39e93',
    mutedDot: '#c2beb5',
    error: '#e5534b',
    errorCross: '#ee756e',
  },
  obsidian: {
    core: '#0f131d',
    star: '#dceeff',
    starGlow: '#5cc6fc',
    outerGlow: '#3186ff',
    conic: [
      [0, '#1b49b2'],
      [150, '#3186ff'],
      [232, '#5cc6fc'],
      [276, '#9b72cb'],
      [308, '#ea4335'],
      [334, '#fbbc04'],
      [350, '#eaf4ff'],
      [360, '#1b49b2'],
    ],
    warning: '#f2b84b',
    warningBright: '#fbe19d',
    success: '#50a37b',
    successCheck: '#68bd94',
    muted: '#8a8a98',
    mutedDot: '#b2b2be',
    error: '#e5534b',
    errorCross: '#ee756e',
  },
}

const SILENT_TASK_TOOLS = new Set(['TaskCreate', 'TaskUpdate', 'TodoWrite'])

function parseHex(hex) {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

function toHex(n) {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0')
}

function lerpHex(a, b, t) {
  const [ar, ag, ab] = parseHex(a)
  const [br, bg, bb] = parseHex(b)
  return `#${toHex(ar + (br - ar) * t)}${toHex(ag + (bg - ag) * t)}${toHex(ab + (bb - ab) * t)}`
}

function sampleConic(stops, deg) {
  const d = ((deg % 360) + 360) % 360
  for (let i = 0; i < stops.length - 1; i++) {
    const [d0, c0] = stops[i]
    const [d1, c1] = stops[i + 1]
    if (d >= d0 && d <= d1) {
      const span = d1 - d0
      const t = span <= 0 ? 0 : (d - d0) / span
      return lerpHex(c0, c1, t)
    }
  }
  return stops[0][1]
}

function conicArcs(stops, cx, cy, r, _sw, segments = 24) {
  const step = 360 / segments
  let out = ''
  for (let i = 0; i < segments; i++) {
    const a0 = i * step
    const a1 = a0 + step + 1.5
    const rad0 = ((a0 - 90) * Math.PI) / 180
    const rad1 = ((a1 - 90) * Math.PI) / 180
    const x0 = (cx + r * Math.cos(rad0)).toFixed(2)
    const y0 = (cy + r * Math.sin(rad0)).toFixed(2)
    const x1 = (cx + r * Math.cos(rad1)).toFixed(2)
    const y1 = (cy + r * Math.sin(rad1)).toFixed(2)
    const color = sampleConic(stops, a0)
    out += `<path d="M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}" stroke="${color}"/>`
  }
  return out
}

/** Whether a ring state carries CSS animation and needs an interactive Svg frame on desktop. */
export function ringAnimated(state) {
  return state === 'running' || state === 'waiting'
}

/** Accessible alt text matching existing transcript assertions. */
export function ringAlt(state) {
  return state === 'error' ? 'failed' : state
}

/** Tools whose ToolUse row is collapsed/hidden natively by Claude Desktop's task card. */
export function isSilentTaskTool(tool) {
  return SILENT_TASK_TOOLS.has(tool)
}

/**
 * Pure-vector 16x16 (20x20 viewBox for outer glow headroom) status ring SVG, ported from Obsidian Prism style.css:
 * - running: Prism conic orbit ring (2.4s) + glowing pulsing star core (2.2s, or pill dot for subagent)
 * - waiting: amber pulsing dot ring (waiting on background tasks)
 * - done: green check ring with inner radial wash
 * - pending: gray dot ring
 * - error: red cross ring with inner radial wash
 */
export function statusRingSvg(state, opts = {}) {
  const size = typeof opts.size === 'number' && opts.size > 0 ? opts.size : 16
  const turn = typeof opts.turn === 'number' && opts.turn > 0 ? opts.turn : 2.4
  const palKey = opts.palette === 'obsidian' ? 'obsidian' : 'warm'
  const p = RING_PALETTES[palKey]
  const variant = opts.variant === 'subagent' ? 'subagent' : 'default'
  const modeAttr = typeof opts.mode === 'string' && opts.mode !== '' ? ` data-mode="${opts.mode}"` : ''
  const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 20 20" data-ring-state="${state}" data-ring-palette="${palKey}"${modeAttr}>`

  if (state === 'running') {
    const style =
      `<style>.ring-spin{transform-origin:10px 10px;transform-box:view-box;animation:facet-ring-spin ${turn}s linear infinite}` +
      '.ring-star{transform-origin:10px 10px;transform-box:view-box;animation:facet-ring-star 2.2s ease-in-out infinite}' +
      '@keyframes facet-ring-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}' +
      '@keyframes facet-ring-star{0%,100%{transform:scale(.82);opacity:.78}50%{transform:scale(1.16);opacity:1}}' +
      '@media (prefers-reduced-motion:reduce){.ring-spin,.ring-star{animation:none;opacity:1}}</style>'
    const defs =
      '<defs>' +
      '<radialGradient id="facet-ro" cx="50%" cy="50%" r="50%">' +
      `<stop offset="0%" stop-color="${p.outerGlow}" stop-opacity="0.36"/>` +
      `<stop offset="68%" stop-color="${p.outerGlow}" stop-opacity="0.36"/>` +
      `<stop offset="86%" stop-color="${p.outerGlow}" stop-opacity="0.18"/>` +
      `<stop offset="100%" stop-color="${p.outerGlow}" stop-opacity="0"/>` +
      '</radialGradient>' +
      '<radialGradient id="facet-rs" cx="50%" cy="50%" r="50%">' +
      `<stop offset="0%" stop-color="${p.star}" stop-opacity="1"/>` +
      `<stop offset="36%" stop-color="${p.star}" stop-opacity="0.92"/>` +
      `<stop offset="62%" stop-color="${p.starGlow}" stop-opacity="0.56"/>` +
      `<stop offset="100%" stop-color="${p.starGlow}" stop-opacity="0"/>` +
      '</radialGradient>' +
      '</defs>'
    const aura = '<circle cx="10" cy="10" r="9.8" fill="url(#facet-ro)"/>'
    const backing = `<circle cx="10" cy="10" r="7.9" fill="${p.core}"/>`
    const ring = `<g class="ring-spin" fill="none" stroke-width="1.9" stroke-linecap="butt">${conicArcs(p.conic, 10, 10, 7.05, 1.9, 24)}</g>`
    const innerMask = `<circle cx="10" cy="10" r="6.1" fill="${p.core}"/>`
    const star =
      variant === 'subagent'
        ? '<g class="ring-star">' +
          '<ellipse cx="10" cy="10" rx="5.2" ry="2.8" fill="url(#facet-rs)"/>' +
          `<rect x="6.5" y="9" width="7" height="2" rx="1" fill="${p.star}"/>` +
          '</g>'
        : '<g class="ring-star">' +
          '<circle cx="10" cy="10" r="4.6" fill="url(#facet-rs)"/>' +
          `<circle cx="10" cy="10" r="1.95" fill="${p.star}"/>` +
          '</g>'

    return `${head}${style}${defs}${aura}${backing}${ring}${innerMask}${star}</svg>`
  }

  if (state === 'waiting') {
    const style =
      '<style>.ring-wait-dot{transform-origin:10px 10px;transform-box:view-box;animation:facet-ring-wait 2.2s ease-in-out infinite}' +
      '@keyframes facet-ring-wait{0%,100%{transform:scale(.82);opacity:.78}50%{transform:scale(1.16);opacity:1}}' +
      '@media (prefers-reduced-motion:reduce){.ring-wait-dot{animation:none;opacity:1}}</style>'
    const defs =
      '<defs>' +
      '<radialGradient id="facet-wo" cx="50%" cy="50%" r="50%">' +
      `<stop offset="0%" stop-color="${p.warning}" stop-opacity="0.36"/>` +
      `<stop offset="72%" stop-color="${p.warning}" stop-opacity="0.28"/>` +
      `<stop offset="100%" stop-color="${p.warning}" stop-opacity="0"/>` +
      '</radialGradient>' +
      '<radialGradient id="facet-wi" cx="50%" cy="50%" r="50%">' +
      `<stop offset="0%" stop-color="${p.warning}" stop-opacity="0.16"/>` +
      `<stop offset="100%" stop-color="${p.warning}" stop-opacity="0"/>` +
      '</radialGradient>' +
      '<radialGradient id="facet-wd" cx="50%" cy="50%" r="50%">' +
      `<stop offset="0%" stop-color="${p.warningBright}" stop-opacity="1"/>` +
      `<stop offset="48%" stop-color="${p.warning}" stop-opacity="0.45"/>` +
      `<stop offset="100%" stop-color="${p.warning}" stop-opacity="0"/>` +
      '</radialGradient>' +
      '</defs>'
    const aura = '<circle cx="10" cy="10" r="9.8" fill="url(#facet-wo)"/>'
    const core = `<circle cx="10" cy="10" r="7.6" fill="${p.core}"/>`
    const wash = '<circle cx="10" cy="10" r="6.5" fill="url(#facet-wi)"/>'
    const rim = `<circle cx="10" cy="10" r="7.1" fill="none" stroke="${p.warning}" stroke-opacity="0.86" stroke-width="1.6"/>`
    const dot =
      '<g class="ring-wait-dot">' +
      '<circle cx="10" cy="10" r="4.6" fill="url(#facet-wd)"/>' +
      `<circle cx="10" cy="10" r="2.05" fill="${p.warningBright}"/>` +
      '</g>'

    return `${head}${style}${defs}${aura}${core}${wash}${rim}${dot}</svg>`
  }

  if (state === 'done') {
    const defs =
      '<defs>' +
      '<radialGradient id="facet-do" cx="50%" cy="50%" r="50%">' +
      `<stop offset="0%" stop-color="${p.success}" stop-opacity="0.34"/>` +
      `<stop offset="72%" stop-color="${p.success}" stop-opacity="0.22"/>` +
      `<stop offset="100%" stop-color="${p.success}" stop-opacity="0"/>` +
      '</radialGradient>' +
      '<radialGradient id="facet-di" cx="50%" cy="50%" r="50%">' +
      `<stop offset="0%" stop-color="${p.success}" stop-opacity="0.15"/>` +
      `<stop offset="100%" stop-color="${p.success}" stop-opacity="0"/>` +
      '</radialGradient>' +
      '</defs>'
    const aura = '<circle cx="10" cy="10" r="9.8" fill="url(#facet-do)"/>'
    const core = `<circle cx="10" cy="10" r="7.6" fill="${p.core}"/>`
    const wash = '<circle cx="10" cy="10" r="6.5" fill="url(#facet-di)"/>'
    const rim = `<circle cx="10" cy="10" r="7.1" fill="none" stroke="${p.success}" stroke-opacity="0.78" stroke-width="1.6"/>`
    const check = `<path d="M6.6 10.2L8.9 12.5L13.6 7.5" fill="none" stroke="${p.successCheck}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`

    return `${head}${defs}${aura}${core}${wash}${rim}${check}</svg>`
  }

  if (state === 'error') {
    const defs =
      '<defs>' +
      '<radialGradient id="facet-eo" cx="50%" cy="50%" r="50%">' +
      `<stop offset="0%" stop-color="${p.error}" stop-opacity="0.34"/>` +
      `<stop offset="72%" stop-color="${p.error}" stop-opacity="0.22"/>` +
      `<stop offset="100%" stop-color="${p.error}" stop-opacity="0"/>` +
      '</radialGradient>' +
      '<radialGradient id="facet-ei" cx="50%" cy="50%" r="50%">' +
      `<stop offset="0%" stop-color="${p.error}" stop-opacity="0.15"/>` +
      `<stop offset="100%" stop-color="${p.error}" stop-opacity="0"/>` +
      '</radialGradient>' +
      '</defs>'
    const aura = '<circle cx="10" cy="10" r="9.8" fill="url(#facet-eo)"/>'
    const core = `<circle cx="10" cy="10" r="7.6" fill="${p.core}"/>`
    const wash = '<circle cx="10" cy="10" r="6.5" fill="url(#facet-ei)"/>'
    const rim = `<circle cx="10" cy="10" r="7.1" fill="none" stroke="${p.error}" stroke-opacity="0.82" stroke-width="1.6"/>`
    const cross = `<path d="M7.2 7.2L12.8 12.8M12.8 7.2L7.2 12.8" fill="none" stroke="${p.errorCross}" stroke-width="1.7" stroke-linecap="round"/>`

    return `${head}${defs}${aura}${core}${wash}${rim}${cross}</svg>`
  }

  // pending: gray dot ring
  const core = `<circle cx="10" cy="10" r="7.4" fill="${p.core}" fill-opacity="0.85"/>`
  const rim = `<circle cx="10" cy="10" r="7.1" fill="none" stroke="${p.muted}" stroke-opacity="0.46" stroke-width="1.35"/>`
  const dot = `<circle cx="10" cy="10" r="2.0" fill="${p.mutedDot}" fill-opacity="0.9"/>`

  return `${head}${core}${rim}${dot}</svg>`
}

/** Whether a tool call represents waiting on or running a background task. */
export function isBackgroundWaitTool(tool, input) {
  if (tool === 'Monitor' || tool === 'TaskOutput' || tool === 'WaitForMcpServers') return true
  if (input === null || typeof input !== 'object') return false
  if (tool === 'Bash' && input.run_in_background === true) return true
  if (tool === 'Agent' && (input.run_in_background === true || input.isolation === 'remote')) return true

  return false
}

export function normalizeStepStatus(status) {
  if (status === 'completed' || status === 'done') return 'completed'
  if (status === 'in_progress') return 'in_progress'

  return 'pending'
}

/** Extract normalized step-plan items from TodoWrite or TaskList tool outputs. */
export function extractStepItems(tool, output) {
  if (output === null || typeof output !== 'object') return null

  if (tool === 'TodoWrite' && Array.isArray(output.newTodos)) {
    const items = []
    for (const t of output.newTodos) {
      if (t === null || typeof t !== 'object') continue
      const label = String(t.content ?? t.activeForm ?? '').trim()
      if (label === '') continue
      items.push({ label, status: normalizeStepStatus(t.status), isBlocked: false })
    }

    return items.length > 0 ? items : null
  }

  if (tool === 'TaskList' && Array.isArray(output.tasks)) {
    const items = []
    for (const t of output.tasks) {
      if (t === null || typeof t !== 'object') continue
      const label = String(t.subject ?? '').trim()
      if (label === '') continue
      items.push({
        label,
        status: normalizeStepStatus(t.status),
        isBlocked: Array.isArray(t.blockedBy) && t.blockedBy.length > 0,
      })
    }

    return items.length > 0 ? items : null
  }

  return null
}

/** Map a step item to its status ring state. */
export function stepRingState(item, waitingBg = false) {
  if (item.status === 'completed') return 'done'
  if (item.status === 'in_progress') return waitingBg || item.isBlocked ? 'waiting' : 'running'

  return 'pending'
}

/** Compute completed count, total count, and overall ring state for a step list. */
export function summarizeSteps(items, waitingBg = false) {
  const total = items.length
  const completed = items.filter(i => i.status === 'completed').length
  const active = items.filter(i => i.status === 'in_progress')
  let state = 'pending'

  if (total > 0 && completed === total) {
    state = 'done'
  } else if (active.length > 0) {
    state = waitingBg || active.every(i => i.isBlocked) ? 'waiting' : 'running'
  }

  return { completed, total, state }
}
