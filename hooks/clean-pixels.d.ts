// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (the PixelClip format and clip names of Prism's companion stage)
// Modified 2026-12-05: declare Facet's own Shard and Mochi clips (tools/build_clean_pixels.py).

import type { CatPixelClip, ClawdPixelClip, PixelClip } from './prism-pixels.js'

export const CLEAN_NAMES: { readonly clawd: 'Shard'; readonly cat: 'Mochi' }
/** Dark-scheme colors; the clips' color indices point here. */
export const PIXEL_PALETTE: readonly string[]
/** The same indices, deeper for light schemes. */
export const PIXEL_PALETTE_LIGHT: readonly string[]
export const PIXEL_PALETTES: { readonly dark: readonly string[]; readonly light: readonly string[] }
export const PIXEL_CLIPS: {
  readonly clawd: Record<ClawdPixelClip | 'wake' | 'loaf' | 'settle' | 'tilt', PixelClip>
  readonly cat: Record<CatPixelClip | 'typing' | 'stretch' | 'happyHeart' | 'error' | 'thinking' | 'compacting' | 'angry' | 'yawn', PixelClip>
}
