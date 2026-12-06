// SPDX-License-Identifier: GPL-3.0-only
// Facet crystal — a Claude Code desktop derivative of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Modified 2026-12-06: new file, the types of i18n.js.

export type LangChoice = 'auto' | 'zh-cn' | 'zh-tw' | 'ja' | 'en'
export type Lang = Exclude<LangChoice, 'auto'>

export declare const LANGS: readonly LangChoice[]
export declare const DEFAULT_LANG: LangChoice
export declare const LANG_NAMES: Readonly<Record<LangChoice, string>>
export declare const LANG_ALIASES: Readonly<Record<string, LangChoice>>

export declare function langOfLocale(locale: string | undefined): Lang
export declare function systemLocale(): string
export declare function resolveLang(choice: unknown): Lang
export declare function setLang(choice: unknown): Lang
export declare function currentLang(): Lang
export declare function tr(src: string, vars?: Readonly<Record<string, unknown>>): string
export declare function trList(items: readonly string[]): string
export declare function missingTranslations(): string[]
export declare function translationEntries(): [string, Partial<Record<Lang, string>>][]
