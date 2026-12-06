// SPDX-License-Identifier: GPL-3.0-only
// Facet crystal — a Claude Code desktop derivative of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Modified 2026-12-06: new file. The language choice (/facet lang) and the four languages' text.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'
import { LANG_NAMES, langOfLocale, missingTranslations, resolveLang, setLang, tr, translationEntries } from './i18n.js'

// The system's locale for "auto" here, whatever the machine's own.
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

/** A store kept in a Map, and the panes the command opened. */
function engine(on, stored = {}) {
  const box = new Map(Object.entries(stored))
  const opened = []

  on('store.get', (_, e) => ({ value: box.get(e.key) }))
  on('store.set', (_, e) => (box.set(e.key, e.value), { value: undefined }))
  on('store.delete', (_, e) => (box.delete(e.key), { value: undefined }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('ui.open', (_, e) => (opened.push(e.title), { value: { isPlaced: true } }))
  return { box, opened }
}

test('a locale picks its language: Chinese by script or region, Japanese, else English', ZH, () => {
  expect(langOfLocale('zh-CN')).toBe('zh-cn')
  expect(langOfLocale('zh-Hans-SG')).toBe('zh-cn')
  expect(langOfLocale('zh-TW')).toBe('zh-tw')
  expect(langOfLocale('zh-Hant')).toBe('zh-tw')
  expect(langOfLocale('zh-HK')).toBe('zh-tw')
  expect(langOfLocale('ja-JP')).toBe('ja')
  expect(langOfLocale('en-GB')).toBe('en')
  expect(langOfLocale('fr-FR')).toBe('en')
  expect(langOfLocale('')).toBe('zh-cn')
})

test('auto and unknown choices follow the system; aliases name a language', ZH, () => {
  expect(resolveLang('auto')).toBe('zh-cn')
  expect(resolveLang(undefined)).toBe('zh-cn')
  expect(resolveLang('klingon')).toBe('zh-cn')
  expect(resolveLang('ZH-TW')).toBe('zh-tw')
  expect(resolveLang('jp')).toBe('ja')
  expect(resolveLang('english')).toBe('en')
  expect(resolveLang('zh-hant')).toBe('zh-tw')
})

test('every line has all four languages, and each keeps its placeholders', ZH, () => {
  expect(missingTranslations()).toEqual([])
  const entries = translationEntries()
  expect(entries.length).toBeGreaterThan(200)
  const names = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort().join(',')

  for (const [src, row] of entries) {
    expect(Object.keys(row).length).toBe(3)
    for (const text of Object.values(row)) expect(`${src} → ${names(text)}`).toBe(`${src} → ${names(src)}`)
  }
})

test('tr fills placeholders in the language shown, and a line it does not know reads as written', ZH, () => {
  setLang('ja')
  expect(tr('{turns}轮 {steps}步', { turns: 3, steps: 12 })).toBe('3ターン 12ステップ')
  setLang('en')
  expect(tr('缓存剩余 {t}', { t: '4:05' })).toBe('Cache 4:05 left')
  expect(tr('Facet: opened usage pane.')).toBe('Facet: opened usage pane.')
  setLang('zh-tw')
  expect(tr('Facet: opened usage pane.')).toBe('Facet：已開啟用量面板。')
  expect(tr('no such line {x}', { x: 1 })).toBe('no such line 1')
  setLang('zh-cn')
  expect(tr('打开 Facet crystal 设置')).toBe('打开 Facet crystal 设置')
})

test('/facet lang stores the choice and answers in the new language; a bad one is refused', ZH, async ($, on) => {
  const { box, opened } = engine(on)

  expect((await $.command.run({ command: 'facet', args: 'lang ja' })).text).toBe('Facet：言語を 日本語 にしました')
  expect(box.get('lang')).toBe('ja')
  expect((await $.command.run({ command: 'facet', args: 'usage' })).text).toBe('Facet：使用量パネルを開きました。')
  expect(opened.at(-1)).toBe('Facet crystal 使用量')

  expect((await $.command.run({ command: 'facet', args: 'lang english' })).text).toBe('Facet: language set to English')
  expect(box.get('lang')).toBe('en')
  expect((await $.command.run({ command: 'facet', args: 'pets off' })).text).toBe('Facet: pets off')

  expect((await $.command.run({ command: 'facet', args: 'lang klingon' })).text).toBe('Usage: /facet lang auto|zh-cn|zh-tw|ja|en')
  expect(box.get('lang')).toBe('en')

  // auto follows the machine the mod runs on, which the pin above does not reach.
  const pinned = globalThis.__FACET_LOCALE__
  delete globalThis.__FACET_LOCALE__
  const sys = setLang('auto')
  const said = tr('Facet: language set to {name}', { name: `${tr('自动')} · ${LANG_NAMES[sys]}` })
  const pets = tr('Facet: {what} {value}', { what: tr('pets'), value: tr('on') })
  globalThis.__FACET_LOCALE__ = pinned
  setLang('zh-cn')

  expect((await $.command.run({ command: 'facet', args: 'lang auto' })).text).toBe(said)
  expect(box.get('lang')).toBe('auto')
  expect((await $.command.run({ command: 'facet', args: 'pets on' })).text).toBe(pets)
})

test('a stored language is used from the first command of a session', ZH, async ($, on) => {
  engine(on, { lang: 'zh-tw' })

  expect((await $.command.run({ command: 'facet', args: 'settings' })).text).toBe('Facet：已開啟設定面板。')
  expect((await $.command.run({ command: 'facet', args: 'motion sometimes' })).text).toBe('用法：/facet motion off|subtle|standard|ultra（on 即 ultra）')
})

test('the settings pane offers the languages by their own names and draws itself in the one picked', ZH, async ($, on) => {
  const { box } = engine(on, { settingsTab: 'appearance' })
  await $.command.run({ command: 'facet', args: 'lang en' })
  const ui = await $.ui.mount(PANE)

  expect(await ui.find({ type: 'Text', text: 'Language' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Glow strength' })).toBeDefined()
  for (const [id, name] of [['zh-cn', '简体中文'], ['zh-tw', '繁體中文'], ['ja', '日本語'], ['en', 'English'], ['auto', 'Auto']]) {
    const button = await ui.find({ type: 'Button', key: `seg-lang-${id}` })
    expect(button).toBeDefined()
    expect(await ui.find({ type: 'Button', key: `seg-lang-${id}`, text: name })).toBeDefined()
  }
  expect((await ui.find({ key: 'seg-lang-en' }))?.props.variant).toBe('primary')

  await ui.press({ key: 'seg-lang-ja' })
  expect(box.get('lang')).toBe('ja')
  expect(await ui.find({ type: 'Text', text: '言語' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '背景の光の強さ' })).toBeDefined()
  await ui.unmount()
})
