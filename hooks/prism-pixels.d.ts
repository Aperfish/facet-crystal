// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism's Clawd and cat companions, dual-mascot-rig.js)
// Modified 2026-12-05: declare the Client pixel clips, including dangle and flat.
// Modified 2026-12-05: add Prism software-event clips and 9 slash-command theater clips.

export type PixelRect = readonly [x: number, y: number, w: number, h: number, colorIndex: number]
export type PixelFrame = { readonly ms: number; readonly rects: readonly PixelRect[] }
export type PixelClip = { readonly ms: number; readonly frames: readonly PixelFrame[] }

export type ClawdPixelClip =
  | 'idle'
  | 'look'
  | 'thinking'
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

export const PIXEL_PALETTE: readonly string[]
export const PIXEL_VIEW: {
  readonly clawd: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  readonly cat: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  readonly px: number
  readonly pivot: { readonly x: number; readonly y: number }
}
export const PIXEL_CLIPS: {
  readonly clawd: Record<ClawdPixelClip, PixelClip>
  readonly cat: Record<CatPixelClip, PixelClip>
}
