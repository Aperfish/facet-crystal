// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi
// Modified 2026-12-05: new file, tests for the settings schema and the settings pane rebuilt
// Modified 2026-12-06: these tests read Facet's text in Simplified Chinese, whatever the machine's locale.
// on Prism's control-center logic (presets, sub-tabs, batch apply, lenient import); the pane's
// buttons checked end to end through Facet's own /facet handler.
// @ts-nocheck: the test stubs answer only the fields the mod reads.

import { expect, test } from 'claude-code/testing'

import { withValue } from './panes-math.js'
import {
  CONFIG_SCHEMA,
  commandsFor,
  defaultSettings,
  exportConfig,
  IMPORT_MAX,
  importSummary,
  parseImport,
  presetActive,
  sanitize,
  SCENE_PRESETS,
  SETTINGS_KEYS,
  SETTINGS_SCHEMA,
  SETTINGS_TABS,
  settingsFrom,
  tabOf,
} from './settings-schema.js'

// Facet's text in Simplified Chinese here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'zh-CN'
// The mod itself runs apart from this file: its language comes from its settings page.
const ZH = { options: { lang: 'zh-cn' } } as const

const PANE = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'Pane',
  requestId: 'facet-settings',
  props: { title: '', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

const PARTS = { hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'duo' }

/**
 * A store and the session state kept in Maps, so a pane button runs Facet's real /facet handler
 * end to end. `writes` lists each store key written, in order.
 */
function engine(on, stored = {}, parts = PARTS) {
  const box = new Map(Object.entries(stored))
  const states = new Map([['parts', { value: parts, version: 1 }]])
  const writes = []
  const toasts = []

  on('store.get', (_, e) => ({ value: box.get(e.key) }))
  on('store.set', (_, e) => (box.set(e.key, e.value), writes.push(e.key), { value: undefined }))
  on('state.get', (_, e, next) => (states.has(e.key) ? { value: states.get(e.key) } : next(e)))
  on('state.set', (_, e) => {
    const version = (states.get(e.key)?.version ?? 0) + 1

    states.set(e.key, { value: e.value, version })
    return { value: { isSet: true, version } }
  })
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  return { box, states, writes, toasts }
}

// ── The table ──────────────────────────────────────────────────────────────

test('every setting has a default that passes its own check, and every tab names real settings', ZH, () => {
  const defaults = defaultSettings()

  for (const key of SETTINGS_KEYS) {
    expect(sanitize(key, defaults[key])).toEqual({ valid: true, value: defaults[key] })
    expect(typeof SETTINGS_SCHEMA[key].command(defaults[key])).toBe('string')
  }
  for (const tab of SETTINGS_TABS) for (const key of tab.keys) expect(SETTINGS_KEYS).toContain(key)
  expect(SETTINGS_TABS.map(t => t.id)).toEqual(['appearance', 'interaction', 'modules', 'about'])
  expect(tabOf('modules')).toBe('modules')
  expect(tabOf('nope')).toBe('appearance')
  expect(tabOf(undefined)).toBe('appearance')
})

test('sanitize reads values the lenient way Prism does', ZH, () => {
  expect(sanitize('look', 'claude')).toEqual({ valid: true, value: 'warm' })
  expect(sanitize('look', ' Obsidian ')).toEqual({ valid: true, value: 'obsidian' })
  // The older motion switch reads as the levels at either end.
  expect(sanitize('motion', 'off')).toEqual({ valid: true, value: 'off' })
  expect(sanitize('motion', 'TRUE')).toEqual({ valid: true, value: 'ultra' })
  expect(sanitize('motion', false)).toEqual({ valid: true, value: 'off' })
  expect(sanitize('motion', ' Subtle ')).toEqual({ valid: true, value: 'subtle' })
  // Prism's higher frame rates come as close as Desktop allows; a number reads as its text.
  expect(sanitize('fps', 60)).toEqual({ valid: true, value: '60' })
  expect(sanitize('fps', 'native')).toEqual({ valid: true, value: '60' })
  expect(sanitize('fps', '45').valid).toBe(false)
  expect(sanitize('menu', 'off')).toEqual({ valid: true, value: false })
  expect(sanitize('aura', '35')).toEqual({ valid: true, value: 35 })
  expect(sanitize('glass', '40%')).toEqual({ valid: true, value: 40 })
  expect(sanitize('pet', 'prism')).toEqual({ valid: true, value: 'duo' })
  expect(sanitize('pet', 'clawd')).toEqual({ valid: true, value: 'shard' })

  expect(sanitize('glass', 95).valid).toBe(false)
  expect(sanitize('blur', 2.5).valid).toBe(false)
  expect(sanitize('blur', -1).valid).toBe(false)
  expect(sanitize('motion', 'yes').valid).toBe(false)
  expect(sanitize('accent', 'neon')).toMatchObject({ valid: false, reason: expect.stringContaining('cobalt') })
  expect(sanitize('nope', 1)).toEqual({ valid: false, reason: '未知字段' })
})

test('stored junk falls back to the defaults; the switches come from the parts', ZH, () => {
  const s = settingsFrom({ accent: 'neon', corner: 'round', glass: 35, aura: '50', sound: true }, { ...PARTS, pets: false, fold: 'x' })

  expect(s).toMatchObject({ accent: 'follow', corner: 'balanced', glass: 35, aura: 50, sound: true, pets: false, fold: true })
  expect(settingsFrom(undefined, undefined)).toEqual(defaultSettings())
})

test('a preset lights when its keys match; a batch runs only what changes, in table order', ZH, () => {
  const defaults = defaultSettings()

  expect(Object.keys(SCENE_PRESETS)).toEqual(['ultra', 'focus', 'eco'])
  expect(presetActive(defaults, 'ultra')).toBe(false)
  expect(presetActive({ ...defaults, aura: 100, fps: '60' }, 'ultra')).toBe(true)
  expect(commandsFor(SCENE_PRESETS.eco, defaults)).toEqual(['aura 0', 'motion off', 'pets off'])
  expect(commandsFor(SCENE_PRESETS.focus, defaults)).toEqual(['aura 35', 'motion subtle', 'pets off'])
  expect(commandsFor(SCENE_PRESETS.ultra, { ...defaults, aura: 100, fps: '60' })).toEqual([])
  expect(commandsFor(SCENE_PRESETS.ultra, defaults)).toEqual(['aura 100', 'fps 60'])
  // Legacy Prism resolves to the default duo, so it does not resend the pet mode.
  expect(commandsFor({ pet: 'prism', pets: false }, defaults)).toEqual(['pets off'])
  expect(commandsFor({ pet: 'clawd' }, defaults)).toEqual(['pets shard'])
})

// ── Export and import ──────────────────────────────────────────────────────

test('the export is Prism-shaped: schema, time and every setting, junk put back to the default', ZH, () => {
  const data = JSON.parse(exportConfig({ ...defaultSettings(), look: 'warm', accent: 'neon', aura: 50 }, Date.UTC(2026, 11, 5)))

  expect(data.schema).toBe(CONFIG_SCHEMA)
  expect(data.exportedAt).toBe('2026-12-05T00:00:00.000Z')
  expect(Object.keys(data.settings)).toEqual([...SETTINGS_KEYS])
  expect(data.settings).toMatchObject({ look: 'warm', accent: 'follow', aura: 50 })
})

test('an export imports back whole', ZH, () => {
  const mine = { ...defaultSettings(), look: 'warm-charcoal', corner: 'soft', blur: 10, sound: true, soundTool: true, pets: false }
  const result = parseImport(exportConfig(mine, 0))

  expect(result.skipped).toEqual([])
  expect(result.patch).toEqual(mine)
  expect(commandsFor(result.patch, defaultSettings())).toEqual(['warm-charcoal', 'corner soft', 'blur 10', 'pets off', 'sound on', 'sound tool on'])
})

test('the older Facet format still imports: the version is read past, the switches come out of parts', ZH, () => {
  const v1 = JSON.stringify({ version: 1, look: 'warm', parts: { hud: true, pets: false, spinner: true, fold: true, toolrows: false, pet: 'duo' }, motion: true, glass: 40, blur: 28, rim: 'cobalt', aura: 70, sound: false })
  const result = parseImport(v1)

  expect(result.skipped).toEqual([])
  expect(result.patch).toMatchObject({ look: 'warm', pets: false, toolrows: false, rim: 'cobalt' })
})

test('a Prism export brings the settings both have and skips the rest', ZH, () => {
  const prism = JSON.stringify({
    schema: 'obsidian-prism-config-v1',
    version: '1.0.9-beta.4',
    settings: { palette: 'warm', accentTone: 'iris', cornerStyle: 'sharp', ambientIntensity: '35', motionLevel: 'ultra', mascot: 'crab' },
  })
  const result = parseImport(prism)

  expect(result.patch).toEqual({ look: 'warm', accent: 'iris', corner: 'sharp', aura: 35, motion: 'ultra' })
  expect(result.skipped).toEqual([{ field: 'mascot', reason: '未知字段' }])
})

test('the import skips what it cannot use, silently for secrets, and refuses what it cannot read', ZH, () => {
  const result = parseImport('{"look":"neon","glass":99,"apiKey":"sk-123","__proto__":{"x":1},"extra":1,"aura":40}')

  expect(result.patch).toEqual({ aura: 40 })
  expect(result.skipped.map(s => s.field)).toEqual(['look', 'glass', 'extra'])
  expect(importSummary(result, 1)).toMatch(/已读入 1 项，改了 1 项；已跳过：look（须是 .*）、glass（须是 10 到 90 的整数）、extra（未知字段）/)

  expect(parseImport('not json').error).toBe('不是有效的 JSON')
  expect(parseImport('[1]').error).toBe('需要一个 JSON 对象')
  expect(parseImport(' '.repeat(IMPORT_MAX + 1)).error).toContain('128 KB')
  expect(importSummary(parseImport('[1]'), 0)).toBe('导入失败：需要一个 JSON 对象')
  expect(importSummary(parseImport('{"aura":70}'), 0)).toBe('已读入 1 项，和当前一样')
})

test('selects keep an off-grid value', ZH, () => {
  expect(withValue(['0', '4', '8', '12'], '10')).toEqual(['0', '4', '8', '10', '12'])
  expect(withValue(['10', '20'], '20')).toEqual(['10', '20'])
})

// ── The pane ───────────────────────────────────────────────────────────────

test('the pane opens on Appearance with the presets and the sub-tabs on top', ZH, async ($, on) => {
  engine(on, { aura: 100, fps: '60' })
  const ui = await $.ui.mount(PANE)

  for (const id of ['ultra', 'focus', 'eco']) expect(await ui.find({ type: 'Button', key: `preset-${id}` })).toBeDefined()
  expect((await ui.find({ key: 'preset-ultra' }))?.props.variant).toBe('primary')
  expect((await ui.find({ key: 'preset-eco' }))?.props.variant).toBe('secondary')
  expect((await ui.find({ key: 'tab-appearance' }))?.props.variant).toBe('primary')
  expect(await ui.find({ type: 'Text', text: '背景光晕强度' })).toBeDefined()
  expect(await ui.find({ key: 'toggle-pets' })).toBeUndefined()
  await ui.unmount()
})

test('a sub-tab is kept in the store and comes back the next time the pane opens', ZH, async ($, on) => {
  const { box } = engine(on)
  const ui = await $.ui.mount(PANE)

  await ui.press({ key: 'tab-interaction' })
  expect(box.get('settingsTab')).toBe('interaction')
  await ui.unmount()

  const again = await $.ui.mount(PANE)
  expect((await again.find({ key: 'tab-interaction' }))?.props.variant).toBe('primary')
  expect(await again.find({ key: 'toggle-pets' })).toBeDefined()
  expect(await again.find({ key: 'seg-pet-duo' })).toBeDefined()
  expect(await again.find({ key: 'seg-pet-shard' })).toBeDefined()
  await again.unmount()
})

test("pane buttons reach Facet's own /facet handler and store the change", ZH, async ($, on) => {
  const { box } = engine(on, { settingsTab: 'appearance' })
  const ui = await $.ui.mount(PANE)

  expect((await ui.find({ key: 'seg-motion-ultra' }))?.props.variant).toBe('primary')
  await ui.press({ key: 'seg-motion-off' })
  await ui.press({ key: 'seg-accent-iris' })
  await ui.press({ key: 'seg-look-warm' })
  await ui.press({ key: 'seg-aura-35' })
  await ui.press({ key: 'seg-rim-cobalt' })
  await ui.select({ key: 'select-blur', value: '16' })
  expect(Object.fromEntries(['motion', 'accent', 'look', 'aura', 'rim', 'blur'].map(k => [k, box.get(k)]))).toEqual({
    motion: 'off', accent: 'iris', look: 'warm', aura: 35, rim: 'cobalt', blur: 16,
  })
  // The pane redraws from what was stored.
  expect((await ui.find({ key: 'seg-motion-ultra' }))?.props.variant).toBe('secondary')
  expect((await ui.find({ key: 'seg-motion-off' }))?.props.variant).toBe('primary')
  expect((await ui.find({ key: 'seg-accent-iris' }))?.props.variant).toBe('primary')
  await ui.unmount()
})

test('a part switch stores the parts and the session value', ZH, async ($, on) => {
  const { box, states } = engine(on, { settingsTab: 'interaction' })
  const ui = await $.ui.mount(PANE)

  await ui.press({ key: 'toggle-fold' })
  expect(box.get('parts')).toMatchObject({ fold: false, pets: true })
  expect(states.get('parts').value).toMatchObject({ fold: false })
  expect((await ui.find({ key: 'toggle-fold' }))?.props.variant).toBe('secondary')
  await ui.unmount()
})

test('pressing the value already set writes nothing', ZH, async ($, on) => {
  const { writes } = engine(on, { accent: 'amber' })
  const ui = await $.ui.mount(PANE)

  await ui.press({ key: 'seg-accent-amber' })
  expect(writes).toEqual([])
  await ui.unmount()
})

test('off-grid values keep a lit segment and a select option of their own', ZH, async ($, on) => {
  engine(on, { aura: 50, glass: 35, blur: 10 })
  const ui = await $.ui.mount(PANE)

  expect((await ui.find({ key: 'seg-aura-50' }))?.props.variant).toBe('primary')
  expect((await ui.find({ type: 'Select', key: 'select-glass' }))?.props.options.map(o => o.value)).toContain('35')
  expect((await ui.find({ type: 'Select', key: 'select-blur' }))?.props.value).toBe('10')
  await ui.unmount()
})

test('a preset applies its changed keys as one batch and then lights', ZH, async ($, on) => {
  const { box, writes } = engine(on)
  const ui = await $.ui.mount(PANE)

  await ui.press({ key: 'preset-focus' })
  expect(box.get('aura')).toBe(35)
  expect(box.get('parts')).toMatchObject({ pets: false })
  expect(writes.filter(k => k !== 'lookCache')).toEqual(['aura', 'motion', 'parts'])
  expect(box.get('motion')).toBe('subtle')
  expect((await ui.find({ key: 'preset-focus' }))?.props.variant).toBe('primary')
  await ui.unmount()
})

test('the tool cue says when the chimes are off', ZH, async ($, on) => {
  engine(on, { settingsTab: 'modules', sound: false, soundTool: true })
  const ui = await $.ui.mount(PANE)

  expect(await ui.find({ type: 'Text', text: /提示音现在是关的/ })).toBeDefined()
  expect((await ui.find({ key: 'toggle-soundTool' }))?.props.variant).toBe('primary')
  await ui.unmount()
})

test('the About tab carries the attribution', ZH, async ($, on) => {
  engine(on, { settingsTab: 'about' })
  const ui = await $.ui.mount(PANE)

  expect(await ui.find({ type: 'Text', text: /GPL-3.0-only/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /RMvdesi/ })).toBeDefined()
  expect(await ui.find({ key: 'config-copy' })).toBeDefined()
  await ui.unmount()
})

test('copy puts the Prism-shaped JSON on the clipboard', ZH, async ($, on) => {
  const copied = []
  engine(on, { accent: 'neon', soundTool: true })
  on('clock.now', () => ({ value: 0 }))
  on('ui.copy', (_, e) => {
    copied.push(e.text)

    return { value: { isCopied: true } }
  })
  const ui = await $.ui.mount(PANE)

  await ui.press({ key: 'config-copy' })
  const data = JSON.parse(copied[0])
  expect(data.schema).toBe(CONFIG_SCHEMA)
  expect(data.settings).toMatchObject({ accent: 'follow', soundTool: true })
  await ui.unmount()
})

test('pasting a config stores only the changed fields and says what went in and what was skipped', ZH, async ($, on) => {
  const { box, writes, toasts } = engine(on)
  const ui = await $.ui.mount(PANE)

  await ui.input({ key: 'config-import', text: '{"version":1,"look":"warm","glass":99,"parts":{"pets":false,"hud":true}}' })
  expect(box.get('look')).toBe('warm')
  expect(box.get('parts')).toMatchObject({ pets: false, hud: true })
  expect(writes).not.toContain('glass')
  expect(toasts.join('\n')).toMatch(/已读入 3 项，改了 2 项；已跳过：glass/)
  await ui.unmount()
})
