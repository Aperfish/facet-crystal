// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism companion stage)
// Modified 2026-12-06: expose the runtime modes and scheme for the original art.
// Modified 2026-12-06: the companions doze after 3 minutes idle (2 in the quiet hours), not 45 s (30 s).

import type { CatLead, ClawdLead } from '../types'

/** What Clawd shows under what the app is doing. */
export type ClawdBase = 'rest' | 'thinking' | 'typing' | 'compacting' | 'angry'
/** What the cat shows: its own cycle, or asleep while Clawd works. */
export type CatBase = 'rest' | 'asleep'
export type PetView = { moving?: boolean; mirror?: boolean; idleMs?: number | null; scheme?: 'dark' | 'light' }
export const PET_VIEW: Readonly<{ x: number; y: number; width: number; height: number }>
export const PET_SIZE: { clawd: { width: number; height: number }; cat: { width: number; height: number } }
export function clawdQuestionPixels(scheme?: PetView['scheme']): readonly (readonly [x: number, y: number, width: number, height: number, color: string])[]
export function clawdSvg(base: ClawdBase, lead?: ClawdLead | null, nonce?: number, dozeMs?: number, view?: PetView): string
export function catSvg(base: CatBase, lead?: CatLead | null, nonce?: number, dozeMs?: number, view?: PetView): string
export const DOZE_DAY_MS: number
export const DOZE_NIGHT_MS: number
export function prismDozeMs(hour?: number): number
