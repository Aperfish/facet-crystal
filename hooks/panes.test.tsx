// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi
// Modified 2026-12-05: verify that importing a companion choice keeps the requested visibility.
// Modified 2026-12-04: new file, tests for the usage and settings panes, the context vial and the footer buttons.
// Modified 2026-12-05: unique chart ids, scheme-following colours, blur 0–64 import, off-grid
// select values, the context breakdown, compact, cache misses, speeds and the spend limit;
// the palette presets and the tool cue.
// Modified 2026-12-05: accent, corner and tool-cue controls and their config fields.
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
  withValue,
} from './panes-math.js'
import { exportConfig, importSummary, parseConfig } from './panes-config.js'
import { ACCENT_TONES, CODE_THEMES, CORNER_PRESETS, LOOKS as ALL_LOOKS } from './palettes.js'
import { CHIMES, CHIMES_WITH_TOOL, TOOL_CUE } from './sound.js'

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
  on('store.get', () => ({ value: undefined }))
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

test('the usage pane shows context, tokens, cache hit, quota and a time-to-limit', async ($, on) => {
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

test('the usage pane splits subagents from the main conversation', async ($, on) => {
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

test('the settings pane lists the looks, the parts and the attribution', async ($, on) => {
  seed(on, { parts: { hud: true, pets: false, spinner: true, fold: true, toolrows: true, pet: 'duo' } })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })

  expect(await ui.find({ type: 'Button', text: /● 底部统计栏/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /○ 桌宠/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /GPL-3.0-only/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /RMvdesi/ })).toBeDefined()
  await ui.unmount()
})

test('a toggle runs /facet', async ($, on) => {
  const ran = []
  seed(on, { parts: { hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'prism' } })
  on('command.run', (_, e) => {
    ran.push(`${e.command} ${e.args}`)

    return { text: 'ok' }
  })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })
  await ui.press({ key: 'toggle-pets' })

  expect(ran).toEqual(['facet pets off'])
  await ui.unmount()
})

test('the time-to-limit guess is a straight line', () => {
  // Half used with half the window gone: it fills exactly at the reset, so never before.
  expect(limitEstimate(50, 2.5 * HOUR, 0, 5 * HOUR)).toContain('不会触顶')
  // 60% used with 4 of 5 hours left: 0.6 per hour, full in ~40 min? no: 1 h used, 0.4 left at 0.6/h.
  expect(limitEstimate(60, 4 * HOUR, 0, 5 * HOUR)).toContain('约 40 分 后触顶')
  expect(limitEstimate(100, 1, 0, 5 * HOUR)).toBe('已达上限')
  expect(limitEstimate(0, 4 * HOUR, 0, 5 * HOUR)).toContain('暂无法估算')
  expect(spanText(90 * 60_000)).toBe('1 小时 30 分')
  expect(spanText(50 * HOUR)).toBe('2 天 2 小时')
})

test('token sums and the hit rate', () => {
  expect(sumUsage([{ input_tokens: 1, cache_read_input_tokens: 2, cache_creation_input_tokens: 3, output_tokens: 4 }, {}])).toEqual({
    input: 1, cacheRead: 2, cacheWrite: 3, output: 4,
  })
  expect(hitRate(91, 100)).toBe(91)
  expect(hitRate(0, 0)).toBeNull()
})

const RIMS = ['default', 'warm', 'cobalt', 'iris', 'amber', 'mono']
const LOOKS_LIST = ['obsidian', 'warm', 'obsidian-dark', 'daylight-crystal', 'warm-charcoal', 'warm-alabaster']

test('config export is switches only, and import is strict', () => {
  const text = exportConfig({ look: 'warm', hud: true, pets: false, spinner: true, fold: true, toolrows: false, pet: 'duo', motion: true, glass: 40, blur: 28, rim: 'cobalt', aura: 70, sound: false })
  expect(JSON.parse(text)).toEqual({
    version: 1, look: 'warm', parts: { hud: true, pets: false, spinner: true, fold: true, toolrows: false, pet: 'duo' }, motion: true, glass: 40, blur: 28, rim: 'cobalt', aura: 70, sound: false,
  })
  const ok = parseConfig(text, LOOKS_LIST, RIMS)
  expect(ok.rejected).toEqual([])
  expect(ok.commands).toEqual(['warm', 'pets duo', 'hud on', 'pets off', 'spinner on', 'fold on', 'toolrows off', 'motion on', 'sound off', 'glass 40', 'rim cobalt', 'aura 70', 'blur 28'])

  const bad = parseConfig('{"look":"neon","glass":95,"blur":65,"rim":"red","aura":101,"motion":"yes","parts":{"hud":1,"fold":"no","x":true},"extra":1}', LOOKS_LIST, RIMS)
  expect(bad.commands).toEqual([])
  expect(bad.rejected.map(r => r.field)).toEqual(['extra', 'look', 'parts.x', 'parts.hud', 'parts.fold', 'motion', 'glass', 'rim', 'aura', 'blur'])
  expect(parseConfig('not json', LOOKS_LIST, RIMS).rejected[0].field).toBe('JSON')
  expect(parseConfig('[1]', LOOKS_LIST, RIMS).rejected[0].field).toBe('JSON')
  expect(importSummary(bad)).toContain('没有应用任何字段')
})

test('pasting settings applies each field through /facet and says what went in', async ($, on) => {
  const ran = []
  const toasts = []
  seed(on, { parts: { hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'prism' } })
  on('command.run', (_, e) => {
    ran.push(e.args)

    return { text: 'ok' }
  })
  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })
  await ui.input({ key: 'config-import', text: '{"look":"warm","glass":99}' })

  expect(ran).toEqual(['warm'])
  expect(toasts.join('\n')).toMatch(/已应用：look.*已拒绝：glass/)
  await ui.unmount()
})

test('the copy button puts the settings JSON on the clipboard', async ($, on) => {
  const copied = []
  seed(on, { parts: { hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'prism' } })
  on('ui.copy', (_, e) => {
    copied.push(e.text)

    return { value: { isCopied: true } }
  })
  on('ui.toast', () => ({ value: undefined }))
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })
  await ui.press({ key: 'config-copy' })

  expect(JSON.parse(copied[0]).version).toBe(1)
  await ui.unmount()
})

test('the usage pane counts the prompt cache down, and says when it ran out', async ($, on) => {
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

test('the right-click menu gains two Facet rows and keeps the rows beneath', async ($, on) => {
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

test('the blur select runs /facet blur', async ($, on) => {
  const ran = []
  seed(on, { parts: { hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'prism' } })
  on('command.run', (_, e) => {
    ran.push(e.args)

    return { text: 'ok' }
  })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })
  await ui.select({ key: 'blur', value: '16' })

  expect(ran).toEqual(['blur 16'])
  await ui.unmount()
})

import { breakdownRows, hitRingSvg, lookInk, segmentSvg, sparkSvg, squareSvg, stackSvg, swatchSvg } from './panes-visuals.js'
import { MODES } from './palettes.js'

const INK = lookInk('obsidian')

test('main and subagent steps are booked apart, and the tok/s history keeps the latest', () => {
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

test('the chart art is pure vector', () => {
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

test('the settings pane shows a swatch for each look and the usage pane its charts', async ($, on) => {
  seed(on, { telemetry: FIGURES, usage: BOOKS, parts: { hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'prism' } })
  on('clock.now', () => ({ value: 0 }))
  engine(on, { ...USAGE, cost: { usd: 1.234 } })
  const settings = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })

  expect((await settings.findAll({ type: 'Svg' })).length).toBeGreaterThanOrEqual(6)
  expect(await settings.find({ type: 'Button', text: /○ Warm \(auto\)/ })).toBeDefined()
  await settings.unmount()

  const usage = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })
  const alts = (await usage.findAll({ type: 'Svg' })).map(s => s.props.alt)
  expect(alts.filter(a => a !== '色块')).toEqual(['主对话 token 构成', '缓存命中率 67%', 'tok/s 走势'])
  expect(alts.filter(a => a === '色块').length).toBe(4)
  expect(await usage.find({ type: 'Text', text: /估算费用 \$1\.23/ })).toBeDefined()
  await usage.unmount()
})

test('the minimized widget is a ring with context, quota, cache and speed', async ($, on) => {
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

test('fold and tool-row switches, the rim colour and the aura strength run /facet', async ($, on) => {
  const ran = []
  seed(on, { parts: { hud: true, pets: true, spinner: true, fold: true, toolrows: false, pet: 'prism' } })
  on('command.run', (_, e) => {
    ran.push(e.args)

    return { text: 'ok' }
  })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })

  expect(await ui.find({ type: 'Button', text: /● 长代码块折叠/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /○ 工具行增强/ })).toBeDefined()
  await ui.press({ key: 'toggle-fold' })
  await ui.press({ key: 'toggle-toolrows' })
  await ui.select({ key: 'rim', value: 'iris' })
  await ui.select({ key: 'aura', value: '30' })
  expect(ran).toEqual(['fold off', 'toolrows on', 'rim iris', 'aura 30'])
  await ui.unmount()
})

test('two bars on one page never share a clipPath id', () => {
  const a = segmentSvg([1, 2, 3, 4], INK)
  const b = segmentSvg([1, 2, 3, 4], INK)
  const clip = (svg: string) => /<clipPath id="([^"]+)"/.exec(svg)?.[1]
  expect(clip(a)).toBeDefined()
  expect(clip(a)).not.toBe(clip(b))
  expect(a).toContain(`url(#${clip(a)})`)
  expect(segmentSvg([1], INK, 'facet-seg-main')).toContain('id="facet-seg-main-clip"')
})

test('chart colours follow the look: a pair overrides for the light scheme, a pinned look does not', () => {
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

test('an exported config with an off-grid blur imports; selects keep an off-grid value', () => {
  const text = exportConfig({ look: 'warm', hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'prism', motion: true, glass: 35, blur: 10, rim: 'default', aura: 75, sound: false })
  const result = parseConfig(text, LOOKS_LIST, RIMS)
  expect(result.rejected).toEqual([])
  expect(result.commands).toContain('blur 10')
  expect(parseConfig('{"blur":-1}', LOOKS_LIST, RIMS).rejected[0].field).toBe('blur')
  expect(parseConfig('{"blur":2.5}', LOOKS_LIST, RIMS).rejected[0].field).toBe('blur')
  expect(withValue(['0', '4', '8', '12'], '10')).toEqual(['0', '4', '8', '10', '12'])
  expect(withValue(['10', '20'], '20')).toEqual(['10', '20'])
})

test('the settings pane lists an off-grid glass, blur and aura value in its selects', async ($, on) => {
  on('store.get', (_, e) => ({ value: { glass: 35, blur: 10, aura: 75 }[e.key] }))
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })
  const values = async (key: string) => (await ui.find({ type: 'Select', key }))?.props.options.map(o => o.value)

  expect(await values('glass')).toContain('35')
  expect(await values('blur')).toContain('10')
  expect(await values('aura')).toContain('75')
  expect((await ui.find({ type: 'Select', key: 'blur' }))?.props.value).toBe('10')
  expect(await ui.find({ type: 'Button', text: /底部统计栏（速度 \/ token \/ 缓存）/ })).toBeDefined()
  await ui.unmount()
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

test('the context card breaks the window down and offers to compact from 70%', async ($, on) => {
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

test('no compact button under 70%', async ($, on) => {
  seed(on, { telemetry: FIGURES, usage: BOOKS })
  on('clock.now', () => ({ value: 0 }))
  engine(on, USAGE)
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-usage' })

  expect(await ui.find({ type: 'Button', key: 'usage-compact' })).toBeUndefined()
  await ui.unmount()
})

test('the cache card names the last miss and the recache size', async ($, on) => {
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

test('four speeds: time to first token, latest, 5-step and session averages', async ($, on) => {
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

test('quota bars: semantic colours past 80/92%, and the gateway spend limit', async ($, on) => {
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

test('accent tones, corner presets, code themes and the soft tool cue', () => {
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

const ACCENTS = ['follow', 'cobalt', 'iris', 'amber', 'mono']
const CORNERS = ['sharp', 'balanced', 'soft']

test('accent, corner and the tool cue go out in the config and come back through /facet', () => {
  const text = exportConfig({ look: 'warm', hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'prism', motion: true, glass: 40, blur: 28, rim: 'default', aura: 70, sound: true, soundTool: true, accent: 'iris', corner: 'soft' })
  const data = JSON.parse(text)
  expect(data).toMatchObject({ soundTool: true, accent: 'iris', corner: 'soft' })
  const ok = parseConfig(text, LOOKS_LIST, RIMS, ACCENTS, CORNERS)
  expect(ok.rejected).toEqual([])
  expect(ok.commands.slice(-3)).toEqual(['sound tool on', 'accent iris', 'corner soft'])
  expect(ok.applied).toEqual(expect.arrayContaining(['soundTool', 'accent', 'corner']))

  const bad = parseConfig('{"soundTool":"yes","accent":"neon","corner":5}', LOOKS_LIST, RIMS, ACCENTS, CORNERS)
  expect(bad.commands).toEqual([])
  expect(bad.rejected.map(r => r.field)).toEqual(['soundTool', 'accent', 'corner'])
  expect(bad.rejected[1].reason).toContain('cobalt')
  expect(parseConfig('{"soundTool":false}', LOOKS_LIST, RIMS).commands).toEqual(['sound tool off'])
})

test('the settings pane picks accent and corner, and switches the tool cue, through /facet', async ($, on) => {
  const ran = []
  on('store.get', (_, e) => ({ value: { accent: 'amber', corner: 'sharp', sound: true, soundTool: false }[e.key] }))
  on('command.run', (_, e) => {
    ran.push(e.args)

    return { text: 'ok' }
  })
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })

  expect((await ui.find({ type: 'Select', key: 'accent' }))?.props.value).toBe('amber')
  expect((await ui.find({ type: 'Select', key: 'corner' }))?.props.value).toBe('sharp')
  expect((await ui.find({ type: 'Select', key: 'accent' }))?.props.options.map(o => o.value)).toEqual(ACCENTS)
  expect((await ui.find({ type: 'Select', key: 'corner' }))?.props.options[0].label).toContain('气泡 10')
  expect(await ui.find({ type: 'Button', text: '○ 工具调用轻响' })).toBeDefined()
  await ui.select({ key: 'accent', value: 'cobalt' })
  await ui.select({ key: 'corner', value: 'soft' })
  await ui.press({ key: 'toggle-sound-tool' })
  expect(ran).toEqual(['accent cobalt', 'corner soft', 'sound tool on'])
  await ui.unmount()
})

test('the copy button carries accent, corner and the tool cue; stored junk falls back to the defaults', async ($, on) => {
  const copied = []
  on('store.get', (_, e) => ({ value: { accent: 'neon', corner: 'round', soundTool: true }[e.key] }))
  on('ui.copy', (_, e) => {
    copied.push(e.text)

    return { value: { isCopied: true } }
  })
  on('ui.toast', () => ({ value: undefined }))
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })

  expect(await ui.find({ type: 'Button', text: '● 工具调用轻响（需先开提示音）' })).toBeDefined()
  await ui.press({ key: 'config-copy' })
  expect(JSON.parse(copied[0])).toMatchObject({ accent: 'follow', corner: 'balanced', soundTool: true })
  await ui.unmount()
})

test('pasting accent, corner and the tool cue runs them through /facet', async ($, on) => {
  const ran = []
  on('store.get', () => ({ value: undefined }))
  on('command.run', (_, e) => {
    ran.push(e.args)

    return { text: 'ok' }
  })
  on('ui.toast', () => ({ value: undefined }))
  const ui = await $.ui.mount({ ...PANE, requestId: 'facet-settings' })
  await ui.input({ key: 'config-import', text: '{"accent":"mono","corner":"sharp","soundTool":true}' })

  expect(ran).toEqual(['sound tool on', 'accent mono', 'corner sharp'])
  await ui.unmount()
})
