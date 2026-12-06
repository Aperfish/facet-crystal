// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism's composer HUD)
// Modified 2026-12-04: new file, tests for the telemetry groups in the footer's mode strip.
// Modified 2026-12-05: verify the footer's two pane actions and desktop scope.
// Modified 2026-12-05: speed and tokens only, compact, on the footer's own row.
// Modified 2026-12-05: the line padded to center the figures under the message box.
// Modified 2026-12-06: middle dots lead the two groups.
// Modified 2026-12-06: these tests read Facet's text in Simplified Chinese, whatever the machine's locale.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import { CLOCK_SVG, DATABASE_SVG, GAUGE_SVG } from './hud-row-icons.js'
import { cellsOf, centeredLine, GROUP_GAP, statusLine } from './hud-row'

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

/** A pinned line without its centering: the dots and em spaces at either end. */
function bare(line) {
  return line.replace(/^· +| +·$/g, '')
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

  // Whatever padding the test surface's width calls for, the figures are these.
  expect(bare(lines.at(-1))).toBe(`· 6轮 636步 · 257 tok/s · 首字 1.2s${GROUP_GAP}· 55.4M · 命中 93%`)
  expect(lines.at(-1)).not.toMatch(/62%|5h|周|◔|◷|│/)
  await ui.unmount()
})

test('before any figures the line keeps only what it has', ZH, () => {
  expect(statusLine({ ...FIGURES, tps: null, ttft: null, inputTotal: 0 })).toBe(`· 6轮 636步${GROUP_GAP}· 55.4M`)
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

const LINE = `· 7轮 21步 · 104 tok/s · 首字 2.3s${GROUP_GAP}· 6.9M · 命中 100%`

test('under a wide message box the figures are centered and the tag pushed left; the line still fits', ZH, () => {
  const padded = centeredLine(LINE, 107)
  // A faint dot holds each end, as Desktop trims a status line's outer spaces.
  const before = padded.match(/^·( *)/)[1].length
  const after = padded.match(/( *)·$/)[1].length
  expect(bare(padded)).toBe(LINE)
  // Centered: about 19 cells of em spaces ahead of the figures, a little behind them.
  expect(before).toBeGreaterThanOrEqual(9)
  expect(after).toBeLessThan(before)
  // The tag, padding and figures together leave the model and effort their room, within what
  // drew on screen without cutting anything: an em at each end over the measure, and the em that
  // brings the tag to the left edge.
  expect(5.7 + 3.6 + cellsOf(padded) + 25.6).toBeLessThanOrEqual(107 + 3 * (13 / 7.18))
  // No invisible characters, which Desktop draws as visible marks.
  expect(padded).not.toMatch(/[​-‏⁠-⁯⠀ㅤ]/)
})

test('where the footer has no room to spare, or no width is told, the line is left as it is', ZH, () => {
  expect(centeredLine(LINE, 60)).toBe(LINE)
  expect(centeredLine(LINE, undefined)).toBe(LINE)
})

test('the footer pins the centered line for the width it is drawn at', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES })
  const lines = catchStatus(on)
  const ui = await $.ui.mount({ ...MODE, viewport: { columns: 107, rows: 50 } })

  expect(lines.at(-1)?.startsWith('· ')).toBe(true)
  expect(lines.at(-1)?.endsWith(' ·')).toBe(true)
  await ui.unmount()
})
