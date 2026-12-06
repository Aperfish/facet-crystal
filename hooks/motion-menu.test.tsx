// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi
// Modified 2026-12-06: new file, tests for Prism's motion levels, the frame-rate cap and the
// Modified 2026-12-06: these tests read /facet's replies in English, whatever the machine's locale.
// right-click menu switch.
// @ts-nocheck: the test stubs answer only the fields the mod reads.

import { expect, test } from 'claude-code/testing'
import { PULSE_KINDS, unpackKind } from './backdrop.js'

// /facet's replies in English here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'en-US'
// The mod itself runs apart from this file: its language comes from its settings page.
const EN = { options: { lang: 'en' } } as const

const START = { cwd: 'C:/work', surface: 'desktop', isInteractive: true }
const BACKDROP = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'Backdrop',
  props: { scene: 'facet-obsidian', plugin: 'facet', glass: { blur: 28, opacity: 0.4 } },
} as const
const BAND = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6, bodyColumns: 120 },
} as const

/** A store and the looks set, as the backdrop tests keep them. */
function engine(on, stored = {}) {
  const box = new Map(Object.entries(stored))
  const sets = []

  on('store.get', (_, e) => ({ value: box.get(e.key) }))
  on('store.set', (_, e) => (box.set(e.key, e.value), { value: undefined }))
  on('theme.set', (_, e) => (sets.push(e), { value: { isDrawn: true } }))
  return { box, sets }
}

/** What the backdrop draws now: the shader's file and values, or the still Svg alone. */
async function backdrop($) {
  const ui = await $.ui.mount(BACKDROP)
  const shader = await ui.find({ type: 'Shader' })
  const svg = await ui.find({ type: 'Svg' })

  await ui.unmount()
  return { module: shader?.props.module, values: shader?.props.values, hasSvg: svg !== undefined }
}

async function staticRims($) {
  const ui = await $.ui.mount(BAND)
  const rims = (await ui.findAll({ type: 'Svg' })).filter(svg => svg.props.alt === '' && svg.props.height === 4)

  await ui.unmount()
  return rims.length
}

// ── Motion levels ──────────────────────────────────────────────────────────

test('each motion level: off drops the backdrop, subtle keeps it still, standard and ultra play the shader', EN, async ($, on) => {
  const { box, sets } = engine(on)

  await $.command.run({ command: 'facet', args: 'motion off' })
  expect(box.get('motion')).toBe('off')
  expect(sets.at(-1)?.backdrop).toBeUndefined()
  expect(await staticRims($)).toBe(1)

  await $.command.run({ command: 'facet', args: 'motion subtle' })
  // The glow and the glass are there, but as the still SVG: no shader, so the band keeps its rim line.
  expect(sets.at(-1)?.backdrop?.scene).toBe('facet-obsidian')
  expect(await backdrop($)).toMatchObject({ module: undefined, hasSvg: true })
  expect(await staticRims($)).toBe(1)

  for (const level of ['standard', 'ultra']) {
    await $.command.run({ command: 'facet', args: `motion ${level}` })
    expect((await backdrop($)).module).toMatch(/backdrop-shader\.ts$/)
    expect(await staticRims($)).toBe(0)
  }
  // The older switch still works: on is ultra.
  await $.command.run({ command: 'facet', args: 'motion on' })
  expect(box.get('motion')).toBe('ultra')
})

test('a motion level that does not exist is refused and changes nothing', EN, async ($, on) => {
  const { box } = engine(on, { motion: 'subtle' })

  expect((await $.command.run({ command: 'facet', args: 'motion wild' })).text).toContain('off|subtle|standard|ultra')
  expect((await $.command.run({ command: 'facet', args: 'motion' })).text).toContain('Usage')
  expect(box.get('motion')).toBe('subtle')
})

test('at standard a reply starts without the surge, and a long task ends with a plain done', EN, async ($, on) => {
  engine(on, { motion: 'standard' })
  on('command.register', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start(START)
  const before = (await backdrop($)).values.pulse

  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect((await backdrop($)).values.pulse).toBe(before)
  await $.turn.complete({ reason: 'answer', answer: 'ok', durationMs: 20_000, isAborted: false, turnId: 't1' })
  const values = (await backdrop($)).values
  expect(values.pulse).toBe(before + 1)
  expect(unpackKind(values.kind).kind).toBe(PULSE_KINDS.done)
  // An error still says so.
  await $.turn.start({ text: 'again', turnId: 't2' })
  await $.turn.complete({ reason: 'error', answer: '', durationMs: 900, isAborted: false, turnId: 't2' })
  expect(unpackKind((await backdrop($)).values.kind).kind).toBe(PULSE_KINDS.error)
})

test('a motion switch stored by an older Facet reads as off or ultra', EN, async ($, on) => {
  on('command.register', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000 }, rateLimits: [] } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  const { sets } = engine(on, { motion: false })

  await $.session.start(START)
  expect(sets.at(-1)?.backdrop).toBeUndefined()
})

// ── Frame rate ─────────────────────────────────────────────────────────────

test('/facet fps 60 plays the 60 fps shader file, 30 the usual one; other rates are refused', EN, async ($, on) => {
  const { box } = engine(on)

  expect((await backdrop($)).module).toMatch(/backdrop-shader\.ts$/)
  await $.command.run({ command: 'facet', args: 'fps 60' })
  expect(box.get('fps')).toBe('60')
  expect((await backdrop($)).module).toMatch(/backdrop-shader-60\.ts$/)
  expect((await $.command.run({ command: 'facet', args: 'fps 45' })).text).toContain('Usage')
  expect(box.get('fps')).toBe('60')
  await $.command.run({ command: 'facet', args: 'fps 30' })
  expect((await backdrop($)).module).toMatch(/backdrop-shader\.ts$/)
})

// ── The right-click menu ───────────────────────────────────────────────────

test("/facet menu off takes every Facet row out of the right-click menu and keeps the others'", EN, async ($, on) => {
  const { box } = engine(on)
  on('ui.render', ($, e) => {
    const { Button } = $.ui.resolve(e)

    return <Button key="beneath" onPress={() => undefined}>other row</Button>
  })
  const menu = {
    plugin: 'facet',
    surface: 'desktop',
    component: 'ContextMenu',
    requestId: 'm1',
    props: { selection: { text: 'a\nb' }, code: { text: 'let x = 1', isBlock: true } },
  } as const
  const FACET_ROWS = ['facet-btw', 'facet-quote', 'facet-btw-code', 'facet-open-usage', 'facet-open-settings']
  const rows = async () => {
    const ui = await $.ui.mount(menu)
    const found = []

    for (const key of [...FACET_ROWS, 'beneath']) if (await ui.find({ type: 'Button', key })) found.push(key)
    await ui.unmount()
    return found
  }

  expect(await rows()).toEqual([...FACET_ROWS, 'beneath'])
  await $.command.run({ command: 'facet', args: 'menu off' })
  expect(box.get('menu')).toBe(false)
  expect(await rows()).toEqual(['beneath'])
  await $.command.run({ command: 'facet', args: 'menu on' })
  expect(await rows()).toEqual([...FACET_ROWS, 'beneath'])
})
