// SPDX-License-Identifier: GPL-3.0-only
type Clip = { css: string; g: string; ms: number }
type Reaction = 'poke' | 'hop' | 'tickle'
type Box = { x: number; y: number; width: number; height: number }
export const PRISM_CLIPS: {
  clawd: Record<'idle' | 'look' | 'thinking' | 'typing' | 'compacting' | 'happy' | 'error' | 'sleeping' | Reaction, Clip>
  cat: Record<'idle' | 'look' | 'loaf' | 'settle' | 'wake' | Reaction, Clip>
}
export const PRISM_FILLS: string
export const PRISM_VIEW: { clawd: Box; cat: Box; px: number; pivot: { x: number; y: number } }
