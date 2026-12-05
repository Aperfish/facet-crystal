// SPDX-License-Identifier: GPL-3.0-only
// Facet — Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Modified 2026-12-05: default to Facet's redistributable companion art.
export const LOCAL_PRISM_PETS = false
export const DEFAULT_PET_MODE = LOCAL_PRISM_PETS ? 'prism' : 'duo'

/** Keep older settings usable when a checkout has only the bundled art. */
export function resolvePetMode(mode) {
  return LOCAL_PRISM_PETS && (mode === 'prism' || mode === 'clawd') ? mode : 'duo'
}
