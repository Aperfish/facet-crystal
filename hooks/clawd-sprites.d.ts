// SPDX-License-Identifier: GPL-3.0-only
export type ClawdState = 'idle' | 'look' | 'thinking' | 'typing' | 'happy' | 'sleeping' | 'compacting' | 'error'
export const CLAWD: Record<ClawdState, string>
export const CLAWD_VIEW: { width: number; height: number }
