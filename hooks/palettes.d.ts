// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: accent tones, corner presets and code themes.
type Hex = string

export type ModeName = 'obsidianDark' | 'daylightCrystal' | 'warmCharcoal' | 'warmAlabaster'
export type LookName = 'obsidian' | 'warm' | 'obsidian-dark' | 'daylight-crystal' | 'warm-charcoal' | 'warm-alabaster'

export type Mode = {
  label: string
  gray: {
    anchors: { 'surface-0': Hex; 'text-primary': Hex } & Partial<
      Record<'surface-1' | 'surface-2' | 'surface-3' | 'text-secondary' | 'text-muted', Hex>
    >
  }
  roles: Record<'accent' | 'danger' | 'success' | 'warning' | 'pro', Hex>
  bubble: `#${string}`
  /** The frosted panels' tint over the backdrop, when the look pins this mode. */
  glassTint: `#${string}`
}

export type Look = { label: string; dark?: ModeName; light?: ModeName; scene: 'obsidian' | 'warm' }

export const MODES: Record<ModeName, Mode>
export const LOOKS: Record<LookName, Look>
export const DEFAULT_LOOK: LookName

export type AccentTone = 'follow' | 'cobalt' | 'iris' | 'amber' | 'mono'
export type CornerPreset = 'sharp' | 'balanced' | 'soft'
/** `dark`/`light` null: the look's own accent. */
export const ACCENT_TONES: Record<AccentTone, { label: string; dark: Hex | null; light: Hex | null }>
/** Radii in px: the person's message bubble and a tool row. */
export const CORNER_PRESETS: Record<CornerPreset, { label: string; bubble: number; toolRow: number }>
export const DEFAULT_ACCENT: AccentTone
export const DEFAULT_CORNER: CornerPreset
export const CODE_THEMES: Record<Look['scene'], { dark: string; light: string }>
