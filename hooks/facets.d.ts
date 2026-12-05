// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: new file; the faceted message and tool-row style.
import type { ThemeStyle } from 'claude-code'
import type { AccentTone, CornerPreset } from './palettes.js'

export type BubbleStyle = 'classic' | 'prism' | 'aura'

export const BUBBLE_STYLES: readonly BubbleStyle[]
export const DEFAULT_BUBBLE: BubbleStyle
/** Chamfer per corner preset, in points: the bubble's and a tool row's. */
export const CHAMFERS: Record<CornerPreset, { bubble: number; toolRow: number }>

/** The whole `style` for `$.theme.set`, ready to pass as it is. */
export function facetStyle(options: {
  scheme: 'dark' | 'light' | 'auto'
  palette: 'obsidian' | 'warm'
  corner?: CornerPreset
  bubble?: BubbleStyle
  /** `/facet accent`: tints the raw accent strokes the token can't carry. Absent, the look's own. */
  accent?: AccentTone
}): ThemeStyle
