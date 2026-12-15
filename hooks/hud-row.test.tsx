// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism's composer HUD)
// Modified 2026-12-04: new file, tests for the telemetry groups in the footer's mode strip.
// Modified 2026-12-05: verify the footer's two pane actions and desktop scope.
// Modified 2026-12-05: speed and tokens only, compact, on the footer's own row.
// Modified 2026-12-05: the line padded to center the figures under the message box.
// Modified 2026-12-06: middle dots lead the two groups.
// Modified 2026-12-06: these tests read Facet's text in Simplified Chinese, whatever the machine's locale.
// Modified 2026-12-15: no centering padding; the line drops figures by rank to fit the capped slot.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import { CLOCK_SVG, DATABASE_SVG, GAUGE_SVG } from './hud-row-icons.js'
import { budgetFor, statusLine, widthOf } from './hud-row'

// Facet's text in Simplified Chinese here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'zh-CN'
// The mod itself runs apart from this file: its language comes from its settings page.
const ZH = { options: { lang: 'zh-cn' } } as const

const MODE = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'SessionMode',
  props: { modes: [] },
} as const

const HINT = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'PromptHint',
  props: { isDraft: false, isWorking: false, hint: 'engine hint' },
} as const

const FIGURES = {
  turns: 6, steps: 636, tokens: 55_400_000, cacheRead: 93, inputTotal: 100,
  tps: 257.2, ttft: 1_240, contextPercent: 62, fiveHour: 34, weekly: 12,
}

function seed(on, values) {
  on('state.get', (_, e, next) => (e.key in values ? { value: { value: values[e.key], version: 1 } } : next(e)))
}

/** Every line the mod pins with `$.ui.status`, in order. */
function catchStatus(on) {
  const lines = []
  on('ui.status', (_, e) => {
    lines.push(e.text)

    return { value: undefined }
  })

  return lines
}

test('the footer line holds speed and tokens, compact, with no context or quota', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES })
  const lines = catchStatus(on)
  const ui = await $.ui.mount(MODE)

  // No width told: every figure, plainly joined.
  expect(lines.at(-1)).toBe('6轮 636步 · 257 tok/s · 首字 1.2s · 55.4M · 命中 93%')
  expect(lines.at(-1)).not.toMatch(/62%|5h|周|◔|◷|│/)
  await ui.unmount()
})

test('before any figures the line keeps only what it has', ZH, () => {
  expect(statusLine({ ...FIGURES, tps: null, ttft: null, inputTotal: 0 })).toBe('6轮 636步 · 55.4M')
})

test('the mode strip is the engine’s, its labels kept', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES })
  catchStatus(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>{e.props.modes.join(' & ')}</Text>
  })
  const ui = await $.ui.mount({ ...MODE, props: { modes: ['focus', 'memory paused'] } })

  expect(await ui.find({ type: 'Text', text: 'focus & memory paused' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /tok\/s/ })).toBeUndefined()
  await ui.unmount()
})

test('/facet hud off clears the status line and leaves the engine strip alone', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES, parts: { hud: false, pets: true, spinner: true, pet: 'prism' } })
  const lines = catchStatus(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine</Text>
  })
  const ui = await $.ui.mount(MODE)

  expect(lines.some(line => line !== undefined)).toBe(false)
  expect(await ui.find({ type: 'Text', text: /engine/ })).toBeDefined()
  await ui.unmount()
})

test('the hint line under the footer stays the engine’s', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES })
  catchStatus(on)
  on('ui.render', { component: 'PromptHint' }, ($, e) => $.ui.resolve(e).Text({ children: 'engine hint' }))
  const ui = await $.ui.mount(HINT)

  expect((await ui.findAll({ type: 'Text' })).map(t => t.text)).toEqual(['engine hint'])
  await ui.unmount()
})

test('the terminal footer stays the engine’s', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES })
  const lines = catchStatus(on)
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: 'engine' }))
  const ui = await $.ui.mount({ ...MODE, surface: 'terminal' })

  expect(lines.length).toBe(0)
  await ui.unmount()
})

test('the icon files stay pure vector', ZH, () => {
  for (const svg of [GAUGE_SVG, DATABASE_SVG, CLOCK_SVG]) {
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).not.toContain('href')
    expect(svg).not.toContain('script')
  }
})

test('with room to spare every figure shows, no padding or edge dots', ZH, () => {
  const line = statusLine(FIGURES)
  expect(line).toBe('6轮 636步 · 257 tok/s · 首字 1.2s · 55.4M · 命中 93%')
  expect(line).not.toMatch(/^·|·$|[\u2003\u200b-\u200f\u2060-\u206f\u2800\u3164]/)
})

test('short of room, first token goes first, then cache hit, then speed', ZH, () => {
  const all = statusLine(FIGURES)
  expect(statusLine(FIGURES, widthOf(all) - 1)).toBe('6轮 636步 · 257 tok/s · 55.4M · 命中 93%')
  expect(statusLine(FIGURES, 225)).toBe('6轮 636步 · 257 tok/s · 55.4M')
  expect(statusLine(FIGURES, 150)).toBe('6轮 636步 · 55.4M')
  // Turns, steps and tokens stay however little room there is; the app cuts the rest.
  expect(statusLine(FIGURES, 0)).toBe('6轮 636步 · 55.4M')
})

test('the budget is the slot’s cap on a wide box and shrinks in a narrow window', ZH, () => {
  expect(budgetFor(107)).toBe(225)
  expect(budgetFor(70)).toBeLessThan(225)
  expect(budgetFor(undefined)).toBe(Infinity)
})

test('the footer pins the fitted line for the width it is drawn at', ZH, async ($, on) => {
  seed(on, { telemetry: { ...FIGURES, tokens: 1_200_000, tps: 32 } })
  const lines = catchStatus(on)
  const ui = await $.ui.mount({ ...MODE, viewport: { columns: 107, rows: 50 } })

  expect(widthOf(lines.at(-1))).toBeLessThanOrEqual(225)
  expect(lines.at(-1)?.startsWith('6轮 636步')).toBe(true)
  await ui.unmount()
})
