// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-06: declare the bundled pet modes and their legacy aliases.
import type { Pet } from '../types'

export const PET_MODES: readonly Pet[]
export const PET_MODE_ALIASES: { readonly prism: 'duo'; readonly clawd: 'shard' }
export const DEFAULT_PET_MODE: Pet
export function resolvePetMode(mode: unknown): Pet
