// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi
// Modified 2026-12-05: new file, tests for the plugin's own settings page (userConfig, Desktop
// Modified 2026-12-06: these tests read Facet's text in Simplified Chinese, whatever the machine's locale.
// Settings → Plugins → Facet → Settings) kept in step with the store.
// @ts-nocheck: the test stubs answer only the fields the mod reads.

import { expect, test } from 'claude-code/testing'

import { CONFIG_KEYS, pageSettings, SETTINGS_SCHEMA, userConfigFields } from './settings-schema.js'

// Facet's text in Simplified Chinese here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'zh-CN'
// The mod itself runs apart from this file: its language comes from its settings page.
const ZH = { options: { lang: 'zh-cn' } } as const

const START = { cwd: 'C:/work', surface: 'desktop', isInteractive: true }
const PARTS = { hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'duo' }
const PANE = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'Pane',
  requestId: 'facet-settings',
  props: { title: '', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const
const KIND = { string: 'choice', number: 'number', boolean: 'boolean' }

/**
 * An engine with a store, session state and Facet's rows on its settings page (`config.list`),
 * the page at its defaults unless `pageValues` says otherwise. `deny` lists fields whose write
 * the page refuses. `sets` records each page write as [field, value].
 */
function engine(on, { stored = {}, pageValues = {}, deny = [], failStoreWrite = () => false, rows: withRows = true } = {}) {
  const box = new Map(Object.entries(stored))
  const states = new Map([['parts', { value: box.get('parts') ?? PARTS, version: 1 }]])
  const fields = userConfigFields()
  const pageNow = Object.fromEntries(CONFIG_KEYS.map(key => [key, key in pageValues ? pageValues[key] : SETTINGS_SCHEMA[key].default]))
  const sets = []

  on('store.get', (_, e) => ({ value: box.get(e.key) }))
  on('store.set', (_, e) => {
    if (failStoreWrite(e.key)) throw new Error(`Could not write ${e.key}`)
    box.set(e.key, e.value)
    return { value: undefined }
  })
  on('state.get', (_, e, next) => (states.has(e.key) ? { value: states.get(e.key) } : next(e)))
  on('state.set', (_, e) => {
    const version = (states.get(e.key)?.version ?? 0) + 1

    states.set(e.key, { value: e.value, version })
    return { value: { isSet: true, version } }
  })
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000 }, rateLimits: [] } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 0 }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('ui.open', () => ({ value: undefined }))
  if (withRows) {
    on('config.list', () => ({
      value: [
        { key: 'theme', label: 'Theme', kind: 'choice', value: 'dark', provider: { plugin: 'engine', tier: 'core' }, isLocked: false },
        // Another plugin's field of the same name is never touched.
        { key: 'other.accent', label: 'Accent', kind: 'text', value: 'x', provider: { plugin: 'other', tier: 'user' }, isLocked: false },
        ...CONFIG_KEYS.map(key => ({
          key: `facet.${key}`,
          label: fields[key].title,
          kind: KIND[fields[key].type],
          value: pageNow[key],
          options: fields[key].options,
          provider: { plugin: 'facet', tier: 'user' },
          isLocked: false,
        })),
      ],
    }))
  }
  on('config.set', (_, e) => {
    const field = e.key.slice(e.key.lastIndexOf('.') + 1)

    if (!e.key.startsWith('facet.')) throw new Error(`touched ${e.key}`)
    if (deny.includes(field)) return { deny: 'locked by policy' }
    pageNow[field] = e.value
    sets.push([field, e.value])
    return { value: e.value }
  })
  return { box, states, sets, pageNow }
}

// ── The fields ─────────────────────────────────────────────────────────────

test('every page field is a setting, typed and defaulted from the table', ZH, () => {
  const fields = userConfigFields()

  expect(Object.keys(fields)).toEqual([...CONFIG_KEYS])
  expect(CONFIG_KEYS).not.toContain('pet')
  expect(fields.accent).toMatchObject({ type: 'string', default: 'follow', options: ['follow', 'cobalt', 'iris', 'amber', 'mono'] })
  expect(fields.accent.title).toBe('外观 · 强调色')
  expect(fields.accent.description).toContain('cobalt 钴蓝')
  expect(fields.glass).toMatchObject({ type: 'number', default: 40 })
  expect(fields.glass.description).toContain('10 到 90 的整数')
  expect(fields.hud).toMatchObject({ type: 'boolean', default: true, title: '模块 · 底部统计栏' })
  // The looks are named in English already: no glossary for them.
  expect(fields.look.description).not.toContain('obsidian-dark')
})

test('the page values are read through the table; a value out of range is left out', ZH, () => {
  expect(pageSettings({ accent: 'iris', glass: 999, pets: false, motion: 'on', nope: 1 })).toEqual({ accent: 'iris', pets: false, motion: 'ultra' })
  // A page saved before motion had levels still holds a boolean.
  expect(pageSettings({ motion: false })).toEqual({ motion: 'off' })
  expect(pageSettings(undefined)).toEqual({})
})

// ── session.start ──────────────────────────────────────────────────────────

test('the first time, the page is filled from the store and marked done', ZH, async ($, on) => {
  const { box, sets } = engine(on, { stored: { accent: 'amber', glass: 60, parts: { ...PARTS, pets: false } } })

  await $.session.start(START)
  expect(sets).toEqual([['accent', 'amber'], ['glass', 60], ['pets', false]])
  expect(box.get('settingsPageSynced')).toBe(true)
  // The store keeps what the person had: the page's defaults never won.
  expect(box.get('accent')).toBe('amber')
  expect(box.get('parts')).toMatchObject({ pets: false })
})

test('a refused write marks the first fill partial, so it is tried again next session', ZH, async ($, on) => {
  const { box, sets } = engine(on, { stored: { accent: 'amber', glass: 60 }, deny: ['accent'] })

  await $.session.start(START)
  expect(sets).toEqual([['glass', 60]])
  expect(box.get('settingsPageSynced')).toBe('partial')
  expect(box.get('accent')).toBe('amber')
})

test('after that the page leads: what was saved there comes into the store', ZH, async ($, on) => {
  const { box, states, sets } = engine(on, {
    stored: { settingsPageSynced: true, accent: 'amber', glass: 60 },
    pageValues: { accent: 'iris', glass: 999, pets: false, look: 'warm' },
  })

  await $.session.start(START)
  expect(box.get('accent')).toBe('iris')
  expect(box.get('look')).toBe('warm')
  expect(box.get('parts')).toMatchObject({ pets: false, hud: true })
  // An out-of-range page value is left out: the store keeps 60.
  expect(box.get('glass')).toBe(60)
  // The look is applied again with the page's values, the parts included.
  expect(states.get('parts').value).toMatchObject({ pets: false })
  expect(sets).toEqual([])
})

test('a build with no settings page leaves everything as it was', ZH, async ($, on) => {
  const { box, sets } = engine(on, { stored: { accent: 'amber' }, rows: false })

  await $.session.start(START)
  expect(sets).toEqual([])
  expect(box.get('settingsPageSynced')).toBeUndefined()
  expect(box.get('accent')).toBe('amber')
})

// ── Changes made in a session ──────────────────────────────────────────────

test('a typed /facet change is written back to the page', ZH, async ($, on) => {
  const { box, sets } = engine(on, { stored: { settingsPageSynced: true } })

  await $.command.run({ command: 'facet', args: 'accent iris' })
  await $.command.run({ command: 'facet', args: 'fold off' })
  expect(box.get('accent')).toBe('iris')
  expect(sets).toEqual([['accent', 'iris'], ['fold', false]])
})

test('a command that changes no setting writes nothing', ZH, async ($, on) => {
  const { sets } = engine(on, { stored: { settingsPageSynced: true } })

  await $.command.run({ command: 'facet', args: 'about' })
  await $.command.run({ command: 'facet', args: 'accent follow' })
  expect(sets).toEqual([])
})

test('a pane preset writes the page once, after its last command', ZH, async ($, on) => {
  const { box, sets } = engine(on, { stored: { settingsPageSynced: true } })
  const ui = await $.ui.mount(PANE)

  await ui.press({ key: 'preset-eco' })
  expect(box.get('aura')).toBe(0)
  expect(sets).toEqual([['aura', 0], ['motion', 'off'], ['pets', false]])
  await ui.unmount()
})

// ── Saved on the page while a session runs ─────────────────────────────────

const SEND = { text: 'hello', attachments: [] }

test('a value saved on the page mid-session takes effect when the next prompt is sent', ZH, async ($, on) => {
  const { box, states, sets, pageNow } = engine(on, { stored: { settingsPageSynced: true } })

  await $.session.start(START)
  pageNow.accent = 'amber'
  pageNow.pets = false
  await $.prompt.submit(SEND)
  expect(box.get('accent')).toBe('amber')
  expect(states.get('parts').value).toMatchObject({ pets: false })
  // Nothing is written back: the page already holds it.
  expect(sets).toEqual([])
})

test('a /facet command after a page save keeps the page value instead of writing the old one back', ZH, async ($, on) => {
  const { box, sets, pageNow } = engine(on, { stored: { settingsPageSynced: true } })

  await $.session.start(START)
  pageNow.accent = 'amber'
  await $.command.run({ command: 'facet', args: 'glass 60' })
  expect(box.get('accent')).toBe('amber')
  expect(box.get('glass')).toBe(60)
  expect(sets).toEqual([['glass', 60]])
  expect(pageNow.accent).toBe('amber')
})

test('a write the page refused is not mistaken for a value saved there', ZH, async ($, on) => {
  const { box, pageNow } = engine(on, { stored: { settingsPageSynced: true }, deny: ['accent'] })

  await $.session.start(START)
  await $.command.run({ command: 'facet', args: 'accent iris' })
  expect(pageNow.accent).toBe('follow')
  await $.prompt.submit(SEND)
  // The page still differs from the store, but it never changed: the /facet choice stands.
  expect(box.get('accent')).toBe('iris')
})

test('before the first fill nothing is pulled, so the page defaults never win', ZH, async ($, on) => {
  const { box } = engine(on, { stored: { accent: 'amber' }, pageValues: { glass: 70 }, deny: ['accent'] })

  await $.prompt.submit(SEND)
  expect(box.get('accent')).toBe('amber')
  expect(box.get('glass')).toBeUndefined()
})

test('opening the settings pane brings in a page save, and a press after another one still wins', ZH, async ($, on) => {
  const { box, sets, pageNow } = engine(on, { stored: { settingsPageSynced: true } })

  await $.session.start(START)
  pageNow.look = 'warm'
  await $.command.run({ command: 'facet', args: 'settings' })
  const ui = await $.ui.mount(PANE)

  expect(box.get('look')).toBe('warm')
  expect((await ui.find({ type: 'Button', key: 'seg-look-warm' }))?.props.variant).toBe('primary')
  // Saved on the page after the pane drew, then the pane's own choice of the same field.
  pageNow.accent = 'amber'
  await ui.press({ key: 'seg-accent-follow' })
  expect(box.get('accent')).toBe('follow')
  expect(pageNow.accent).toBe('follow')
  expect(sets).toEqual([['accent', 'follow']])
  await ui.unmount()
})

test('one denied settings row does not discard changes to other rows', ZH, async ($, on) => {
  const { box, pageNow } = engine(on, { stored: { accent: 'amber', glass: 60 }, deny: ['accent'] })
  await $.session.start(START)
  pageNow.glass = 55
  await $.prompt.submit({ text: 'read the settings page' })
  const afterPrompt = box.get('glass')
  await $.session.start(START)
  expect({ afterPrompt, nextPage: pageNow.glass, nextStore: box.get('glass') }).toEqual({
    afterPrompt: 55, nextPage: 55, nextStore: 55,
  })
})

test('a failed store write leaves the page edit available to retry', ZH, async ($, on) => {
  let failGlassWrite = false
  const { box, pageNow } = engine(on, {
    stored: { glass: 60 },
    failStoreWrite: key => failGlassWrite && key === 'glass',
  })
  await $.session.start(START)
  pageNow.glass = 55
  failGlassWrite = true
  await $.prompt.submit({ text: 'first attempt' })
  expect(box.get('glass')).toBe(60)
  expect(box.get('settingsPageSeen')).toMatchObject({ glass: 60 })

  failGlassWrite = false
  await $.prompt.submit({ text: 'retry' })
  expect(box.get('glass')).toBe(55)
  expect(box.get('settingsPageSeen')).toMatchObject({ glass: 55 })
})
