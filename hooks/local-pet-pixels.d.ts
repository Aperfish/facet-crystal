// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: describe the optional local companion data.
import type { CatPixelClip, ClawdPixelClip, PixelClip } from './clean-pixels.js'

export const PIXEL_PALETTE: readonly string[]
export const PIXEL_CLIPS: {
  readonly clawd: Record<ClawdPixelClip, PixelClip>
  readonly cat: Record<CatPixelClip, PixelClip>
} | null
