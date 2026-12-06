// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-06: declare Facet's original runtime prop pixels.
export const PET_PROPS: Readonly<Record<string, readonly (readonly [x: number, y: number, color: string])[]>>

export const CLAWD_QUESTION: {
  readonly x: number
  readonly y: number
  readonly rows: readonly string[]
  readonly colors: Readonly<Record<'dark' | 'light', string>>
}
