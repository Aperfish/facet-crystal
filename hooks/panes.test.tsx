// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi
// Modified 2026-12-05: verify that importing a companion choice keeps the requested visibility.
// Modified 2026-12-04: new file, tests for the usage and settings panes, the context vial and the footer buttons.
// Modified 2026-12-05: unique chart ids, scheme-following colours, blur 0–64 import, off-grid
// select values, the context breakdown, compact, cache misses, speeds and the spend limit;
// the palette presets and the tool cue.
// Modified 2026-12-05: accent, corner and tool-cue controls and their config fields.
// Modified 2026-12-05: the settings pane's tests moved to settings.test.tsx with its rebuild.
// Modified 2026-12-06: a theme card names the look without "(auto)".
// Modified 2026-12-06: the usage pane's header gem is one more chart.
// Modified 2026-12-06: these tests read Facet's text in Simplified Chinese, whatever the machine's locale.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import {
  addStep,
  cacheLeft,
  EMPTY_SPLIT,
  hitRate,
  limitEstimate,
  missText,
  quotaColor,
  quotaLabel,
  quotaLine,
  recentSpeed,
  sessionSpeed,
  spanText,
  sumUsage,
} from './panes-math.js'
import { ACCENT_TONES, CODE_THEMES, CORNER_PRESETS, LOOKS as ALL_LOOKS } from './palettes.js'
import { CHIMES, CHIMES_WITH_TOOL, TOOL_CUE } from './sound.js'

// Facet's text in Simplified Chinese here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'zh-CN'
// The mod itself runs apart from this file: its language comes from its settings page.
const ZH = { options: { lang: 'zh-cn' } } as const

const HOUR = 3_600_000
const FIGURES = {
  turns: 4, steps: 33, tokens: 2_000_000, cacheRead: 1_000_000, inputTotal: 1_500_000,
  tps: 186, contextPercent: 40, fiveHour: 50, weekly: 12,
}

const BOOKS = {
  main: { input: 500_000, cacheWrite: 0, cacheRead: 1_000_000, output: 500_000 },
  sub: { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 },
  tps: [100, 150, 186],
}

const PANE = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'Pane',
  props: { title: '', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

function seed(on, values) {
  on('store.get', (_, e) => ({ value: undefined }))
  on('state.get', (_, e, next) => (e.key in values ? { value: { value: values[e.key], version: 1 } } : next(e)))
}

function engine(on, usage, agents = []) {
  on('session.usage', () => ({ value: usage }))
  on('agent.list', () => ({ value: agents }))
}

const USAGE = {
  startedAt: 0,
  context: { tokens: 400_000, window: 1_000_000, percent: 40 },
  rateLimits: [{ kind: 'five_hour', percentUsed: 50, resetsAt: new Date(2.5 * HOUR).toISOString() }],
}

test('the usage pane shows context, tokens, cache hit, quota and a time-to-limit', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES, usage: BOOKS })
  on('clock.now', () => ({ value: 0 }))
  engine(on, USAGE)
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })

  expect(await ui.find({ type: 'Text', text: /缓存命中率 67%/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /输出 500K/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /重置前不会触顶|后触顶/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /还没有子代理/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^5 小时窗口 50%$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '400K / 1M（40%）' })).toBeDefined()
  await ui.unmount()
})

test('the usage pane splits subagents from the main conversation', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES })
  on('clock.now', () => ({ value: 0 }))
  engine(on, USAGE, [
    {
      id: 'a1', description: 'scout', name: 'scout',
      usage: [{ input_tokens: 10_000, cache_read_input_tokens: 90_000, cache_creation_input_tokens: 0, output_tokens: 5_000 }],
    },
  ])
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })

  expect(await ui.find({ type: 'Text', text: /scout · 输入 10K · 缓存读 90K · 缓存写 0 · 输出 5K/ })).toBeDefined()
  await ui.unmount()
})

test('the time-to-limit guess is a straight line', ZH, () => {
  // Half used with half the window gone: it fills exactly at the reset, so never before.
  expect(limitEstimate(50, 2.5 * HOUR, 0, 5 * HOUR)).toContain('不会触顶')
  // 60% used with 4 of 5 hours left: 0.6 per hour, full in ~40 min? no: 1 h used, 0.4 left at 0.6/h.
  expect(limitEstimate(60, 4 * HOUR, 0, 5 * HOUR)).toContain('约 40 分 后触顶')
  expect(limitEstimate(100, 1, 0, 5 * HOUR)).toBe('已达上限')
  expect(limitEstimate(0, 4 * HOUR, 0, 5 * HOUR)).toContain('暂无法估算')
  expect(spanText(90 * 60_000)).toBe('1 小时 30 分')
  expect(spanText(50 * HOUR)).toBe('2 天 2 小时')
})

test('token sums and the hit rate', ZH, () => {
  expect(sumUsage([{ input_tokens: 1, cache_read_input_tokens: 2, cache_creation_input_tokens: 3, output_tokens: 4 }, {}])).toEqual({
    input: 1, cacheRead: 2, cacheWrite: 3, output: 4,
  })
  expect(hitRate(91, 100)).toBe(91)
  expect(hitRate(0, 0)).toBeNull()
})


test('the usage pane counts the prompt cache down, and says when it ran out', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES })
  on('clock.now', () => ({ value: 1_000_000 }))
  engine(on, { ...USAGE, promptCache: { isWarm: true, ttl: '5m', expiresAt: 1_000_000 + 125_000 } })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })

  expect(await ui.find({ type: 'Client', key: 'facet-ttl' })).toBeDefined()
  await ui.unmount()
  expect(cacheLeft(1_125_000, 1_000_000)).toBe('缓存剩余 2:05')
  expect(cacheLeft(1_000_000, 1_000_000)).toBe('缓存已过期')
  expect(cacheLeft(undefined, 1)).toBe('缓存：暂无')
})

test('the right-click menu gains two Facet rows and keeps the rows beneath', ZH, async ($, on) => {
  const opened = []
  on('ui.render', ($, e) => {
    const { Button } = $.ui.resolve(e)

    return <Button key="beneath" onPress={() => undefined}>other row</Button>
  })
  on('ui.open', (_, e) => {
    opened.push(e.id)

    return { value: { isPlaced: true } }
  })
  const ui = await $.ui.mount({ plugin: 'facet', surface: 'desktop', component: 'ContextMenu', props: {} })

  expect(await ui.find({ type: 'Button', text: 'other row' })).toBeDefined()
  await ui.press({ key: 'facet-open-usage' })
  await ui.press({ key: 'facet-open-settings' })
  expect(opened).toEqual(['facet-usage', 'facet-settings'])
  await ui.unmount()
})

import { breakdownRows, hitRingSvg, lookInk, segmentSvg, sparkSvg, squareSvg, stackSvg, swatchSvg } from './panes-visuals.js'
import { MODES } from './palettes.js'

const INK = lookInk('obsidian')

test('main and subagent steps are booked apart, and the tok/s history keeps the latest', ZH, () => {
  const usage = { input_tokens: 10, cache_creation_input_tokens: 20, cache_read_input_tokens: 30, output_tokens: 40 }
  let books = addStep(EMPTY_SPLIT, true, usage, 123.4)
  books = addStep(books, false, usage, null)
  books = addStep(books, false, usage, 50)

  expect(books.main).toEqual({ input: 10, cacheWrite: 20, cacheRead: 30, output: 40 })
  expect(books.sub).toEqual({ input: 20, cacheWrite: 40, cacheRead: 60, output: 80 })
  expect(books.tps).toEqual([123])
  for (let i = 0; i < 40; i++) books = addStep(books, true, usage, i)
  expect(books.tps.length).toBe(24)
  expect(books.tps.at(-1)).toBe(39)
})

test('the chart art is pure vector', ZH, () => {
  const { rows, colors } = breakdownRows([{ id: 'messages', name: 'Messages', tokens: 10, kind: 'used' }], INK)
  const art = [
    segmentSvg([1, 2, 3, 4], INK),
    segmentSvg([0, 0, 0, 0], INK),
    hitRingSvg(80, INK),
    hitRingSvg(null, INK),
    sparkSvg([1, 5, 3], INK),
    sparkSvg([], INK),
    stackSvg(rows, 100, colors),
    squareSvg('#000', '#fff'),
  ]
  for (const mode of Object.values(MODES)) art.push(swatchSvg(mode))
  for (const svg of art) {
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).not.toContain('<image')
    expect(svg).not.toContain('href')
    expect(svg).not.toContain('script')
  }
})

test('the settings pane shows a swatch for each look and the usage pane its charts', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES, usage: BOOKS, parts: { hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'prism' } })
  on('clock.now', () => ({ value: 0 }))
  engine(on, { ...USAGE, cost: { usd: 1.234 } })
  const settings = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })

  expect((await settings.findAll({ type: 'Svg' })).length).toBeGreaterThanOrEqual(6)
  expect((await settings.find({ type: 'Button', key: 'seg-look-warm', text: /^Warm$/ }))?.props.variant).toBe('secondary')
  await settings.unmount()

  const usage = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })
  const alts = (await usage.findAll({ type: 'Svg' })).map(s => s.props.alt)
  expect(alts.filter(a => a !== '色块')).toEqual(['Facet crystal', '主对话 token 构成', '缓存命中率 67%', 'tok/s 走势'])
  expect(alts.filter(a => a === '色块').length).toBe(4)
  expect(await usage.find({ type: 'Text', text: /估算费用 \$1\.23/ })).toBeDefined()
  await usage.unmount()
})

test('the minimized widget is a ring with context, quota, cache and speed', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES })
  on('clock.now', () => ({ value: 0 }))
  engine(on, { ...USAGE, promptCache: { isWarm: true, ttl: '5m', expiresAt: 125_000 } })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage', props: { ...PANE.props, placement: 'widget' } })

  expect(await ui.find({ type: 'Text', text: '40%' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '5h 50% · 剩余 2:05' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '186 tok/s' })).toBeDefined()
  expect((await ui.findAll({ type: 'Svg' })).length).toBe(1)
  await ui.unmount()
})

test('two bars on one page never share a clipPath id', ZH, () => {
  const a = segmentSvg([1, 2, 3, 4], INK)
  const b = segmentSvg([1, 2, 3, 4], INK)
  const clip = (svg: string) => /<clipPath id="([^"]+)"/.exec(svg)?.[1]
  expect(clip(a)).toBeDefined()
  expect(clip(a)).not.toBe(clip(b))
  expect(a).toContain(`url(#${clip(a)})`)
  expect(segmentSvg([1], INK, 'facet-seg-main')).toContain('id="facet-seg-main-clip"')
})

test('chart colours follow the look: a pair overrides for the light scheme, a pinned look does not', ZH, () => {
  const auto = segmentSvg([1, 1, 1, 1], lookInk('obsidian'))
  expect(auto).toContain(MODES.obsidianDark.roles.accent)
  expect(auto).toContain('@media (prefers-color-scheme: light)')
  expect(auto).toContain(MODES.daylightCrystal.roles.accent)
  const pinned = hitRingSvg(80, lookInk('warm-alabaster'))
  expect(pinned).toContain(MODES.warmAlabaster.roles.success)
  expect(pinned).not.toContain('prefers-color-scheme')
  // No Google-brand chart colours left.
  for (const hex of ['#4285f4', '#fbbc04', '#34a853', '#ea4335']) expect(auto + pinned).not.toContain(hex)
  expect(lookInk('no-such-look').dark.accent).toBe(MODES.obsidianDark.roles.accent)
})

const BREAKDOWN = {
  categories: [
    { id: 'system_prompt', name: 'System prompt', tokens: 20_000, color: 'promptBorder', isDeferred: false, kind: 'used' },
    { id: 'messages', name: 'Messages', tokens: 120_000, color: 'permission', isDeferred: false, kind: 'used' },
    { id: 'mcp_tools_deferred', name: 'MCP tools (deferred)', tokens: 9_000, color: 'inactive', isDeferred: true, kind: 'deferred' },
    { id: 'autocompact_buffer', name: 'Autocompact buffer', tokens: 33_000, color: 'inactive', isDeferred: false, kind: 'buffer' },
    { id: 'free_space', name: 'Free space', tokens: 27_000, color: 'inactive', isDeferred: false, kind: 'free' },
  ],
  totalTokens: 140_000,
  maxTokens: 200_000,
  rawMaxTokens: 200_000,
  percentage: 70,
}

test('the context card breaks the window down and offers to compact from 70%', ZH, async ($, on) => {
  const asked = []
  const toasts = []
  let compacted = 0
  seed(on, { telemetry: FIGURES, usage: BOOKS })
  on('clock.now', () => ({ value: 0 }))
  on('session.usage', (_, e) => {
    asked.push(e?.breakdown)

    return { value: { ...USAGE, context: { tokens: 150_000, window: 200_000, percent: 75, breakdown: BREAKDOWN } } }
  })
  on('agent.list', () => ({ value: [] }))
  on('session.compact', () => {
    compacted += 1

    return { skip: 'test' }
  })
  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })

  expect(asked).toContain('summary')
  expect(await ui.find({ type: 'Svg', alt: '上下文分类构成' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Messages 120K（60%）' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Free space 27K/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /deferred/ })).toBeUndefined()
  await ui.press({ key: 'usage-compact' })
  expect(compacted).toBe(1)
  expect(toasts).toContain('压缩被跳过')
  await ui.unmount()

  const rows = breakdownRows(BREAKDOWN.categories, INK).rows
  expect(rows.map(r => r.kind)).toEqual(['used', 'used', 'buffer', 'free'])
})

test('no compact button under 70%', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES, usage: BOOKS })
  on('clock.now', () => ({ value: 0 }))
  engine(on, USAGE)
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })

  expect(await ui.find({ type: 'Button', key: 'usage-compact' })).toBeUndefined()
  await ui.unmount()
})

test('the cache card names the last miss and the recache size', ZH, async ($, on) => {
  seed(on, { telemetry: FIGURES, usage: BOOKS })
  on('clock.now', () => ({ value: 0 }))
  engine(on, { ...USAGE, promptCache: { isWarm: false, ttl: '5m', lastMissCauses: ['tools_changed', 'ttl_expired_5m'], recacheTokens: 84_000 } })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })

  expect(await ui.find({ type: 'Text', text: '上次未命中：工具列表变了、5 分钟有效期已过' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /重新写入约 84K token/ })).toBeDefined()
  await ui.unmount()
  expect(missText(undefined)).toBeNull()
  expect(missText(['something_new'])).toBe('something_new')
})

test('four speeds: time to first token, latest, 5-step and session averages', ZH, async ($, on) => {
  const usage = { input_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 100 }
  let books = addStep(EMPTY_SPLIT, true, usage, 100, 1000)
  books = addStep(books, true, { ...usage, output_tokens: 300 }, 100, 3000)
  books = addStep(books, false, usage, 50, 500)
  books = addStep(books, true, usage, null, null)
  expect(books.streamOut).toBe(400)
  expect(books.streamMs).toBe(4000)
  expect(sessionSpeed(books)).toBe(100)
  expect(sessionSpeed(EMPTY_SPLIT)).toBeNull()
  expect(sessionSpeed({ main: books.main, sub: books.sub, tps: [] })).toBeNull()
  expect(recentSpeed([10, 20, 30, 40, 50, 60])).toBe(40)
  expect(recentSpeed([])).toBeNull()

  seed(on, { telemetry: { ...FIGURES, ttft: 1_240 }, usage: { ...BOOKS, tps: [100, 150, 186], streamOut: 3_000, streamMs: 20_000 } })
  on('clock.now', () => ({ value: 0 }))
  engine(on, USAGE)
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })
  expect(await ui.find({ type: 'Text', text: '首字 1.2s · 最新 186 · 近 5 步 145 · 全程 150 tok/s' })).toBeDefined()
  await ui.unmount()
})

test('quota bars: semantic colours past 80/92%, and the gateway spend limit', ZH, async ($, on) => {
  expect(quotaColor(79)).toBeUndefined()
  expect(quotaColor(80)).toBe('warning')
  expect(quotaColor(92)).toBe('error')
  expect(quotaLabel('spend_limit')).toContain('花费上限')
  expect(quotaLabel('new_kind')).toBe('new_kind')
  expect(quotaLine('spend_limit', 104, 2 * HOUR, 0)).toBe('已超出 4%（2 小时 0 分后重置）')
  expect(quotaLine('spend_limit', 40, undefined, 0)).toContain('重置时间未知')
  expect(quotaLine('five_hour', 50, 2.5 * HOUR, 0)).toContain('不会触顶')

  seed(on, { telemetry: FIGURES, usage: BOOKS })
  on('clock.now', () => ({ value: 0 }))
  engine(on, {
    ...USAGE,
    rateLimits: [
      { kind: 'five_hour', percentUsed: 85, resetsAt: new Date(2.5 * HOUR).toISOString() },
      { kind: 'seven_day', percentUsed: 95 },
      { kind: 'spend_limit', percentUsed: 104 },
    ],
  })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })
  // The test surface lowers Progress to a label and a bar of Boxes: read the fill off each.
  const drawn = JSON.stringify(await ui.drawn())
  const bar = (label: string) => {
    const at = drawn.indexOf(`"${label}"`)
    const rest = drawn.slice(at)
    const end = rest.indexOf('"type":"Text"', 20)

    return end < 0 ? rest : rest.slice(0, end)
  }
  expect(bar('5 小时窗口')).toContain('"backgroundColor":"warning"')
  expect(bar('每周窗口')).toContain('"backgroundColor":"error"')
  expect(bar('花费上限（网关估算）')).toContain('"backgroundColor":"error"')
  expect(bar('花费上限（网关估算）')).toContain('"width":"100%"')
  expect(drawn).toContain('104%')
  expect(drawn).toContain('已超出 4%')
  await ui.unmount()
})

test('accent tones, corner presets, code themes and the soft tool cue', ZH, () => {
  expect(Object.keys(ACCENT_TONES)).toEqual(['follow', 'cobalt', 'iris', 'amber', 'mono'])
  expect(ACCENT_TONES.follow.dark).toBeNull()
  for (const key of ['cobalt', 'iris', 'amber', 'mono']) {
    expect(ACCENT_TONES[key].dark).toMatch(/^#[0-9a-f]{6}$/)
    expect(ACCENT_TONES[key].light).toMatch(/^#[0-9a-f]{6}$/)
  }
  expect(CORNER_PRESETS.sharp).toMatchObject({ bubble: 10, toolRow: 4 })
  expect(CORNER_PRESETS.balanced).toMatchObject({ bubble: 16, toolRow: 6 })
  expect(CORNER_PRESETS.soft).toMatchObject({ bubble: 22, toolRow: 10 })
  for (const look of Object.values(ALL_LOOKS)) expect(CODE_THEMES[look.scene]).toBeDefined()

  expect(CHIMES.cues.tool).toBeUndefined()
  expect(CHIMES_WITH_TOOL.cues.tool).toBe(TOOL_CUE)
  expect(CHIMES_WITH_TOOL.cues.done).toBe(CHIMES.cues.done)
  expect(TOOL_CUE.layers[0].gain).toBeLessThanOrEqual(0.04)
  expect(TOOL_CUE.layers[0].release).toBeLessThanOrEqual(0.1)
})
