// SPDX-License-Identifier: GPL-3.0-only
// Facet — Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Modified 2026-12-06: ship the original duo and preserve the older solo setting.
export const PET_MODES = ['duo', 'shard']
export const PET_MODE_ALIASES = { prism: 'duo', clawd: 'shard' }
export const DEFAULT_PET_MODE = 'duo'

/** Migrate the former local-art modes while preserving the number of companions. */
export function resolvePetMode(mode) {
  return mode === 'shard' || mode === 'clawd' ? 'shard' : DEFAULT_PET_MODE
}
