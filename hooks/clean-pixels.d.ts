// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (the PixelClip format and clip names of Prism's companion stage)
// Modified 2026-12-06: declare Facet's own Shard and Mochi clips (tools/build_facet_pets.py).
// Modified 2026-12-06: the pressed pose under a rider.

export type PixelRect = readonly [x: number, y: number, w: number, h: number, colorIndex: number]
export type PixelFrame = { readonly ms: number; readonly rects: readonly PixelRect[] }
export type PixelClip = { readonly ms: number; readonly frames: readonly PixelFrame[] }

export type ClawdPixelClip =
  | 'idle'
  | 'look'
  | 'thinking'
  | 'tilt'
  | 'typing'
  | 'compacting'
  | 'happy'
  | 'happyHeart'
  | 'error'
  | 'sleeping'
  | 'poke'
  | 'hop'
  | 'tickle'
  | 'dangle'
  | 'flat'
  | 'salute'
  | 'wow'
  | 'gaze'
  | 'angry'
  | 'worry'
  | 'yawn'
  | 'stretch'
  | 'slashPlan'
  | 'slashGoal'
  | 'slashBoost'
  | 'slashTeam'
  | 'slashBrowser'
  | 'slashCompact'
  | 'slashSchedule'
  | 'slashGrill'
  | 'slashLearnBulb'

export type CatPixelClip =
  | 'idle'
  | 'look'
  | 'loaf'
  | 'settle'
  | 'wake'
  | 'poke'
  | 'hop'
  | 'tickle'
  | 'dangle'
  | 'flat'
  | 'happy'
  | 'worry'
  | 'salute'
  | 'wow'
  | 'tilt'
  | 'gaze'
  | 'slashCompact'
  | 'slashLearnBook'
  | 'sleeping'

export const CLEAN_NAMES: { readonly clawd: 'Claude蟹'; readonly cat: 'Gemini猫' }
/** Dark-scheme colors; the clips' color indices point here. */
export const PIXEL_PALETTE: readonly string[]
/** The same indices, deeper for light schemes. */
export const PIXEL_PALETTE_LIGHT: readonly string[]
export const PIXEL_PALETTES: { readonly dark: readonly string[]; readonly light: readonly string[] }
export const PIXEL_CLIPS: {
  readonly clawd: Record<ClawdPixelClip | 'wake' | 'loaf' | 'settle' | 'pressed', PixelClip>
  readonly cat: Record<CatPixelClip | 'typing' | 'stretch' | 'happyHeart' | 'error' | 'thinking' | 'compacting' | 'angry' | 'yawn' | 'pressed', PixelClip>
}
