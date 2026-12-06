// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism companion stage)
// Modified 2026-12-06: expose the runtime modes and scheme for the original art.

import type { CatLead, ClawdLead } from '../types'

/** What Clawd shows under what the app is doing. */
export type ClawdBase = 'rest' | 'thinking' | 'typing' | 'compacting' | 'angry'
/** What the cat shows: its own cycle, or asleep while Clawd works. */
export type CatBase = 'rest' | 'asleep'
export type PetView = { moving?: boolean; mirror?: boolean; idleMs?: number | null; scheme?: 'dark' | 'light' }
export const PET_SIZE: { clawd: { width: number; height: number }; cat: { width: number; height: number } }
export function clawdSvg(base: ClawdBase, lead?: ClawdLead | null, nonce?: number, dozeMs?: number, view?: PetView): string
export function catSvg(base: CatBase, lead?: CatLead | null, nonce?: number, dozeMs?: number, view?: PetView): string
export function prismDozeMs(hour?: number): number
