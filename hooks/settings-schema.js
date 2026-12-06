// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (settings schema, scene presets, sub-tabs and lenient import, after settings-panel.js)
// Modified 2026-12-05: new file; one table drives the settings pane's rows, its scene presets,
// the stored values' fallbacks, the export and the import, as PRISM_SETTINGS_SCHEMA does in Prism.
// Modified 2026-12-05: the plugin's userConfig fields (Desktop Settings → Plugins → Facet → Settings)
// drawn from the same table, and the page's values read back through it.
// Modified 2026-12-06: shown as Facet crystal (the plugin id and /facet stay).
// Modified 2026-12-06: Prism's four motion levels, a frame-rate cap (the shader's 30 or 60) and
// Modified 2026-12-06: text in the language chosen with /facet lang (hooks/i18n.js).
// the right-click menu switch; Prism's motionLevel, targetFps and contextMenu read on import.

import { RIM_TONES } from './backdrop.js'
import { ACCENT_TONES, CORNER_PRESETS, DEFAULT_ACCENT, DEFAULT_CORNER, DEFAULT_LOOK, LOOKS } from './palettes.js'
import { DEFAULT_PET_MODE, PET_MODE_ALIASES, PET_MODES, resolvePetMode } from './pet-mode.js'
import { DEFAULT_LANG, LANG_ALIASES, LANG_NAMES, LANGS, tr, trList } from './i18n.js'

const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k)
const isObj = v => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Where each part switch lives: inside the stored `parts` object, not a store key of its own. */
export const PART_KEYS = ['hud', 'pets', 'spinner', 'fold', 'toolrows']
const RIM_LABELS = { default: '默认', warm: '暖光', cobalt: '钴蓝', iris: '鸢尾紫', amber: '琥珀', mono: '素灰' }
export const MOTION_LEVELS = ['off', 'subtle', 'standard', 'ultra']
const MOTION_LABELS = { off: '关闭', subtle: '克制', standard: '标准', ultra: '完整' }
/** The shader's frame rates: Desktop takes 30 or 60 alone (Prism's 60 to native). */
export const FRAME_RATES = ['30', '60']
const PET_LABELS = { duo: 'Claude蟹 + Gemini猫', shard: 'Claude蟹' }

const onOff = v => (v ? 'on' : 'off')
const opts = (values, label = String) => values.map(value => [value, label(value)])
const steps = (from, to, by) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by)

/**
 * The settings, in the order an import applies them (`pet` before `pets`: `/facet pets <mode>`
 * also turns the companions on, so a following `pets off` must come after it).
 *
 * kind `enum`: one of `allowed`; `bool`: true or false; `int`: a whole number in [min, max].
 * `options` are what the pane offers ([value, label]); an int's off-grid stored value is added to them.
 * `control`: `segment` (a row of buttons), `select`, `switch` or `looks` (the swatch list).
 * `command` turns a value into the `/facet` arguments that set it.
 */
export const SETTINGS_SCHEMA = Object.freeze({
  look: {
    kind: 'enum', allowed: Object.keys(LOOKS), default: DEFAULT_LOOK, aliases: { claude: 'warm' },
    control: 'looks', title: '主题', desc: '自动版随系统明暗切换，带「固定」的只用一种。',
    options: Object.entries(LOOKS).map(([value, look]) => [value, look.label]),
    command: v => v,
  },
  accent: {
    kind: 'enum', allowed: Object.keys(ACCENT_TONES), default: DEFAULT_ACCENT,
    control: 'segment', title: '强调色', desc: '整套主题的强调色；跟随主题就用主题自己的。',
    options: Object.entries(ACCENT_TONES).map(([value, tone]) => [value, tone.label]),
    command: v => `accent ${v}`,
  },
  corner: {
    kind: 'enum', allowed: Object.keys(CORNER_PRESETS), default: DEFAULT_CORNER,
    control: 'segment', title: '圆角', desc: '消息气泡和工具行的圆角大小。',
    options: Object.entries(CORNER_PRESETS).map(([value, p]) => [value, p.label]),
    command: v => `corner ${v}`,
  },
  aura: {
    kind: 'int', min: 0, max: 100, default: 70,
    control: 'segment', title: '背景光晕强度', desc: '0 关掉光晕，页面保持纯色。',
    options: opts([0, 35, 70, 100], v => (v === 0 ? '关' : `${v}%`)),
    command: v => `aura ${v}`,
  },
  motion: {
    kind: 'enum', allowed: MOTION_LEVELS, default: 'ultra',
    // The older switch: on was everything, off nothing.
    aliases: { on: 'ultra', true: 'ultra', off: 'off', false: 'off' },
    control: 'segment', title: '动效档位',
    desc: '关闭没有背景光晕；克制只留静止的光晕；标准让光晕流动，不带回复开始时的光涌和长任务结束的回波；完整全开。系统开了「减少动态效果」时会停下来。',
    options: MOTION_LEVELS.map(value => [value, MOTION_LABELS[value]]),
    command: v => `motion ${v}`,
  },
  fps: {
    kind: 'enum', allowed: FRAME_RATES, default: '30',
    // Prism's higher rates are as close as Desktop allows.
    aliases: { 120: '60', 180: '60', native: '60' },
    control: 'segment', title: '帧率上限', desc: '流动光晕每秒最多画几帧，60 更顺滑也更耗电；动效在标准或完整时才有用。',
    options: FRAME_RATES.map(value => [value, `${value} 帧`]),
    command: v => `fps ${v}`,
  },
  glass: {
    kind: 'int', min: 10, max: 90, default: 40,
    control: 'select', title: '面板不透明度', desc: '侧边栏等磨砂面板盖在光晕上的不透明度，越低越透。',
    options: opts(steps(10, 90, 10), v => `${v}%`),
    command: v => `glass ${v}`,
  },
  blur: {
    kind: 'int', min: 0, max: 64, default: 28,
    control: 'select', title: '玻璃模糊', desc: '磨砂面板后面光晕的模糊程度。',
    options: opts(steps(0, 64, 4), v => (v === 0 ? '关' : String(v))),
    command: v => `blur ${v}`,
  },
  rim: {
    kind: 'enum', allowed: [...RIM_TONES], default: 'default',
    control: 'segment', title: '输入框光色', desc: '输入框一圈光边的颜色。',
    options: opts([...RIM_TONES], v => RIM_LABELS[v] ?? v),
    command: v => `rim ${v}`,
  },
  pet: {
    kind: 'enum', allowed: PET_MODES, default: DEFAULT_PET_MODE, aliases: PET_MODE_ALIASES,
    control: 'segment', title: '桌宠角色', desc: '选择双宠或仅显示 Claude蟹。',
    options: PET_MODES.map(value => [value, PET_LABELS[value]]),
    command: v => `pets ${resolvePetMode(v)}`,
  },
  pets: {
    kind: 'bool', default: true,
    control: 'switch', title: '桌宠', desc: '输入框上方的两只像素伙伴。',
    command: v => `pets ${onOff(v)}`,
  },
  spinner: {
    kind: 'bool', default: true,
    control: 'switch', title: '水晶加载图标', desc: '工作中显示旋转的棱镜水晶。',
    command: v => `spinner ${onOff(v)}`,
  },
  fold: {
    kind: 'bool', default: true,
    control: 'switch', title: '长内容折叠', desc: '48 行以上的代码块和长输出折起来。',
    command: v => `fold ${onOff(v)}`,
  },
  toolrows: {
    kind: 'bool', default: true,
    control: 'switch', title: '工具行增强', desc: '工具行的状态圆点和徽标。',
    command: v => `toolrows ${onOff(v)}`,
  },
  menu: {
    kind: 'bool', default: true,
    control: 'switch', title: '右键菜单', desc: '右键菜单里的「/btw 追问选中内容」和打开 Facet crystal 用量、设置的入口。',
    command: v => `menu ${onOff(v)}`,
  },
  hud: {
    kind: 'bool', default: true,
    control: 'switch', title: '底部统计栏', desc: '速度、token、缓存命中率，和输入框的棱镜光边。',
    command: v => `hud ${onOff(v)}`,
  },
  sound: {
    kind: 'bool', default: false,
    control: 'switch', title: '水晶提示音', desc: '回合结束、出错、等你回答时的轻声提示。',
    command: v => `sound ${onOff(v)}`,
  },
  soundTool: {
    kind: 'bool', default: false,
    control: 'switch', title: '工具调用轻响', desc: '每次开始调用工具时轻轻一响，要先开提示音。',
    command: v => `sound tool ${onOff(v)}`,
  },
  lang: {
    kind: 'enum', allowed: LANGS, default: DEFAULT_LANG, aliases: LANG_ALIASES,
    control: 'segment', title: '语言', desc: 'Facet 界面文字的语言；自动跟随系统。',
    options: LANGS.map(value => [value, LANG_NAMES[value]]),
    command: v => `lang ${v}`,
  },
})

export const SETTINGS_KEYS = Object.keys(SETTINGS_SCHEMA)

/** Prism's three scene presets, mapped onto Facet's settings: each a patch of a few keys. */
export const SCENE_PRESETS = Object.freeze({
  ultra: Object.freeze({ motion: 'ultra', fps: '60', aura: 100, pets: true }),
  focus: Object.freeze({ motion: 'subtle', aura: 35, pets: false }),
  eco: Object.freeze({ motion: 'off', fps: '30', aura: 0, pets: false }),
})
export const PRESET_LABELS = Object.freeze({ ultra: '全光学', focus: '深度专注', eco: '静默节能' })

/** The pane's sub-tabs, as Prism's; `about` holds no settings. */
export const SETTINGS_TABS = Object.freeze([
  { id: 'appearance', title: '外观', keys: ['look', 'accent', 'corner', 'aura', 'motion', 'fps', 'glass', 'blur', 'rim', 'lang'] },
  { id: 'interaction', title: '工作区', keys: ['pets', 'pet', 'spinner', 'fold', 'toolrows', 'menu'] },
  { id: 'modules', title: '模块', keys: ['hud', 'sound', 'soundTool'] },
  { id: 'about', title: '关于', keys: [] },
])
export const DEFAULT_TAB = 'appearance'
/** The store key of the menu switch: false keeps Facet's entries out of the right-click menu. */
export const STORE_MENU = 'menu'
/** The store key that keeps the open sub-tab across sessions (Prism: `ag-prism:settings-subtab`). */
export const STORE_TAB = 'settingsTab'

export function tabOf(raw) {
  return SETTINGS_TABS.some(t => t.id === raw) ? raw : DEFAULT_TAB
}

/** Every setting at its default. */
export function defaultSettings() {
  const out = {}

  for (const [key, spec] of Object.entries(SETTINGS_SCHEMA)) out[key] = spec.default
  return out
}

/**
 * Checks one value against the table, as Prism's sanitizeKeyVal: aliases are mapped, `'on'`/`'off'`
 * and `'true'`/`'false'` read as booleans, numeric strings (`'40'`, `'40%'`) as numbers.
 * Returns `{ valid: true, value }` or `{ valid: false, reason }`.
 */
export function sanitize(key, raw) {
  if (!hasOwn(SETTINGS_SCHEMA, key)) return { valid: false, reason: tr('未知字段') }
  const spec = SETTINGS_SCHEMA[key]

  if (spec.kind === 'bool') {
    if (typeof raw === 'boolean') return { valid: true, value: raw }
    const low = typeof raw === 'string' ? raw.trim().toLowerCase() : ''

    if (low === 'on' || low === 'true') return { valid: true, value: true }
    if (low === 'off' || low === 'false') return { valid: true, value: false }
    return { valid: false, reason: tr('须是 true 或 false') }
  }
  if (spec.kind === 'int') {
    const n = typeof raw === 'string' && /^\s*\d+\s*%?\s*$/.test(raw) ? Number(raw.replace('%', '')) : raw

    if (Number.isInteger(n) && n >= spec.min && n <= spec.max) return { valid: true, value: n }
    return { valid: false, reason: tr('须是 {min} 到 {max} 的整数', { min: spec.min, max: spec.max }) }
  }
  // A number or a boolean is read as its text, so `60` and an older `true` meet their names.
  let value = typeof raw === 'string' ? raw.trim().toLowerCase() : typeof raw === 'number' || typeof raw === 'boolean' ? String(raw) : raw

  if (typeof value === 'string' && spec.aliases && hasOwn(spec.aliases, value)) value = spec.aliases[value]
  if (spec.allowed.includes(value)) return { valid: true, value }
  return { valid: false, reason: tr('须是 {list} 之一', { list: spec.allowed.join(' | ') }) }
}

/**
 * The settings from what is stored: `stored` maps each store key to its raw value, `parts` is the
 * session's parts value. Anything missing or invalid falls back to its default.
 */
export function settingsFrom(stored, parts) {
  const out = defaultSettings()
  const p = isObj(parts) ? parts : {}

  for (const key of SETTINGS_KEYS) {
    const raw = key === 'pet' || PART_KEYS.includes(key) ? p[key] : stored?.[key]
    const checked = raw === undefined ? undefined : sanitize(key, raw)

    if (checked?.valid) out[key] = checked.value
  }
  return out
}

/** Whether every key a preset sets already has the preset's value (Prism lights that preset). */
export function presetActive(settings, id) {
  const preset = SCENE_PRESETS[id]

  return preset !== undefined && Object.entries(preset).every(([key, value]) => settings[key] === value)
}

/** The `/facet` arguments that take `current` to `current` with `patch` applied, in table order; unchanged keys run nothing. */
export function commandsFor(patch, current) {
  const out = []

  for (const key of SETTINGS_KEYS) {
    if (!hasOwn(patch, key)) continue
    const value = key === 'pet' ? resolvePetMode(patch[key]) : patch[key]
    if (value !== current[key]) out.push(SETTINGS_SCHEMA[key].command(value))
  }
  return out
}

/** The export's schema name. */
export const CONFIG_SCHEMA = 'facet-config-v2'

/** The settings as JSON, Prism's shape: schema, export time and the settings, nothing about the person. */
export function exportConfig(settings, now) {
  const clean = {}

  for (const key of SETTINGS_KEYS) {
    const checked = sanitize(key, settings[key])
    clean[key] = checked.valid ? checked.value : SETTINGS_SCHEMA[key].default
  }
  return JSON.stringify({ schema: CONFIG_SCHEMA, exportedAt: new Date(now).toISOString(), settings: clean }, null, 2)
}

/** A pasted config bigger than this is refused whole, as Prism's 128 KiB. */
export const IMPORT_MAX = 131072
/** Fields an export carries about itself, read past without a word. */
const META_KEYS = ['schema', 'version', 'exportedAt']
/** Prism's own names for the settings both have, so a Prism export brings what fits. */
const KEY_ALIASES = {
  palette: 'look', accentTone: 'accent', cornerStyle: 'corner', ambientIntensity: 'aura',
  motionLevel: 'motion', targetFps: 'fps', contextMenu: 'menu',
}
const SKIP_KEY = /^(__proto__|constructor|prototype)$|apikey|secret|token|password/i

/**
 * Reads a pasted config leniently, as Prism's validateImportedConfigJson: each field that passes
 * goes into `patch`, the rest are skipped with why. Takes this format, the older Facet one
 * (`version: 1`, the switches under `parts`) and a Prism export's matching fields.
 * Returns `{ patch, skipped, error? }`; `error` means nothing could be read at all.
 */
export function parseImport(text) {
  const skipped = []

  if (typeof text !== 'string' || text.length > IMPORT_MAX) return { patch: {}, skipped, error: tr('内容太大（上限 128 KB）') }
  let data

  try {
    data = JSON.parse(text)
  } catch {
    return { patch: {}, skipped, error: tr('不是有效的 JSON') }
  }
  if (!isObj(data)) return { patch: {}, skipped, error: tr('需要一个 JSON 对象') }
  const src = isObj(data.settings) ? data.settings : data
  const fields = {}

  for (const [key, value] of Object.entries(src)) {
    if (SKIP_KEY.test(key) || META_KEYS.includes(key)) continue
    if (key === 'parts' && isObj(value)) {
      for (const [part, v] of Object.entries(value)) {
        if (SKIP_KEY.test(part)) continue
        fields[part] = v
      }
      continue
    }
    fields[KEY_ALIASES[key] ?? key] = value
  }
  const patch = {}

  for (const [key, value] of Object.entries(fields)) {
    const checked = sanitize(key, value)

    if (checked.valid) patch[key] = checked.value
    else skipped.push({ field: key, reason: checked.reason })
  }
  return { patch, skipped }
}

/** One line for the toast after an import. */
export function importSummary(result, changed) {
  if (result.error !== undefined) return tr('导入失败：{error}', { error: result.error })
  const keys = Object.keys(result.patch)
  const done = keys.length === 0 ? tr('没有可用的设置') : tr('已读入 {n} 项，{what}', { n: keys.length, what: changed === 0 ? tr('和当前一样') : tr('改了 {n} 项', { n: changed }) })
  const no = result.skipped.length > 0 ? tr('；已跳过：{list}', { list: trList(result.skipped.map(s => tr('{field}（{reason}）', { field: s.field, reason: s.reason }))) }) : ''

  return done + no
}

// ── The plugin's own settings page (userConfig) ────────────────────────────

/**
 * The settings the plugin's settings page shows, in the pane's tab order. Desktop draws the
 * manifest's `userConfig` as Settings → Plugins → Facet → Settings, and `/config` as rows.
 */
export const CONFIG_KEYS = SETTINGS_TABS.flatMap(tab => tab.keys).filter(key => key !== 'pet' && !SETTINGS_SCHEMA[key].hidden)

function fieldDescription(spec) {
  if (spec.kind === 'enum') {
    const names = (spec.options ?? []).filter(([value, label]) => label !== value && !label.startsWith(value) && /[^\x00-\x7f]/.test(label)).map(([value, label]) => `${value} ${label}`)
    return names.length > 0 ? `${spec.desc} ${names.join(' · ')}` : spec.desc
  }
  if (spec.kind === 'int') return `${spec.desc}（${spec.min} 到 ${spec.max} 的整数，默认 ${spec.default}）`
  return spec.desc
}

/** The manifest's `userConfig`, drawn from the table: plugin.json must hold exactly this. */
export function userConfigFields() {
  const out = {}

  for (const tab of SETTINGS_TABS) {
    for (const key of tab.keys) {
      const spec = SETTINGS_SCHEMA[key]

      if (key === 'pet' || spec.hidden) continue
      const field = {
        type: spec.kind === 'enum' ? 'string' : spec.kind === 'int' ? 'number' : 'boolean',
        title: `${tab.title} · ${spec.title}`,
        description: fieldDescription(spec),
        default: spec.default,
      }

      if (spec.kind === 'enum') field.options = [...spec.allowed]
      out[key] = field
    }
  }
  return out
}

/**
 * The settings page's values, keyed by field, each checked against the table; a value that
 * fails its check (a hand-edited settings.json, say) is left out.
 */
export function pageSettings(values) {
  const out = {}

  for (const key of CONFIG_KEYS) {
    if (values === undefined || values === null || !hasOwn(values, key)) continue
    const checked = sanitize(key, values[key])

    if (checked.valid) out[key] = checked.value
  }
  return out
}

/** The keys whose values differ between two sets of settings, among those given in `next`. */
export function changedKeys(next, current) {
  return Object.keys(next).filter(key => next[key] !== current[key])
}
