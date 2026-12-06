// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi
// Modified 2026-12-05: new file, the types of settings-schema.js.
// Modified 2026-12-06: motion levels, frame rates and the menu switch.
// Modified 2026-12-06: the language setting (lang).

export type SettingKey =
  | 'look' | 'accent' | 'corner' | 'aura' | 'motion' | 'fps' | 'glass' | 'blur' | 'rim'
  | 'pet' | 'pets' | 'spinner' | 'fold' | 'toolrows' | 'menu' | 'hud' | 'sound' | 'soundTool' | 'lang'
export type MotionLevel = 'off' | 'subtle' | 'standard' | 'ultra'
export type FrameRate = '30' | '60'
export type SettingValue = string | number | boolean
export type Settings = Record<SettingKey, SettingValue>

export type SettingSpec = {
  kind: 'enum' | 'bool' | 'int'
  default: SettingValue
  allowed?: readonly string[]
  aliases?: Readonly<Record<string, string>>
  min?: number
  max?: number
  control: 'segment' | 'select' | 'switch' | 'looks'
  title: string
  desc: string
  options?: readonly (readonly [SettingValue, string])[]
  hidden?: boolean
  command: (value: SettingValue) => string
}

export type PresetId = 'ultra' | 'focus' | 'eco'
export type TabId = 'appearance' | 'interaction' | 'modules' | 'about'
export type Tab = { id: TabId; title: string; keys: readonly SettingKey[] }
export type Checked = { valid: true; value: SettingValue } | { valid: false; reason: string }
export type ImportResult = {
  patch: Partial<Settings>
  skipped: { field: string; reason: string }[]
  error?: string
}

export declare const PART_KEYS: readonly SettingKey[]
export declare const MOTION_LEVELS: readonly MotionLevel[]
export declare const FRAME_RATES: readonly FrameRate[]
export declare const SETTINGS_SCHEMA: Readonly<Record<SettingKey, SettingSpec>>
export declare const SETTINGS_KEYS: readonly SettingKey[]
export declare const SCENE_PRESETS: Readonly<Record<PresetId, Readonly<Partial<Settings>>>>
export declare const PRESET_LABELS: Readonly<Record<PresetId, string>>
/** Never empty: the first tab is the fallback. */
export declare const SETTINGS_TABS: readonly [Tab, ...Tab[]]
export declare const DEFAULT_TAB: TabId
export declare const STORE_TAB: string
export declare const STORE_MENU: string
export declare const CONFIG_SCHEMA: string
export declare const IMPORT_MAX: number

export declare function tabOf(raw: unknown): TabId
export declare function defaultSettings(): Settings
export declare function sanitize(key: string, raw: unknown): Checked
export declare function settingsFrom(stored: Readonly<Record<string, unknown>>, parts: unknown): Settings
export declare function presetActive(settings: Settings, id: PresetId): boolean
export declare function commandsFor(patch: Partial<Settings>, current: Settings): string[]
export declare function exportConfig(settings: Settings, now: number): string
export declare function parseImport(text: string): ImportResult
export declare function importSummary(result: ImportResult, changed: number): string

export type UserConfigField = {
  type: 'string' | 'number' | 'boolean'
  title: string
  description: string
  default: SettingValue
  options?: string[]
}

export declare const CONFIG_KEYS: readonly SettingKey[]
export declare function userConfigFields(): Record<string, UserConfigField>
export declare function pageSettings(values: Readonly<Record<string, unknown>> | undefined): Partial<Settings>
export declare function changedKeys(next: Partial<Settings>, current: Settings): SettingKey[]
