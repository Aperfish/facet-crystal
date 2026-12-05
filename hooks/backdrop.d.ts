// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: start and longDone pulse kinds, LONG_TURN_MS and finishKind.
// Modified 2026-12-05: ripple modes, home and wallpaper, packKind and unpackKind.
import type { Palette, Phase } from '../types'

export type SpinnerMode = 'requesting' | 'responding' | 'thinking' | 'tool-input' | 'tool-use'
export type RimTone = 'default' | 'warm' | 'cobalt' | 'iris' | 'amber' | 'mono'
export type Pulse = { n: number; kind: number }
export type RippleMode = 'off' | 'home' | 'on'
export type ShaderValues = {
  palette: number
  scheme: number
  work: number
  context: number
  rimTone: number
  aura: number
  pulse: number
  kind: number
}

export const RIM_TONES: readonly RimTone[]
export const PULSE_KINDS: { error: 1; done: 2; ask: 3; start: 4; longDone: 5 }
export const LONG_TURN_MS: number
export const RIPPLE_MODES: readonly RippleMode[]
export function rippleCode(ripples: RippleMode | number | undefined): 0 | 1 | 2
export function packKind(state: { kind: number; ripples?: RippleMode | number; home?: boolean; wallpaper?: boolean }): number
export function unpackKind(value: number): { kind: number; ripples: number; home: boolean; wallpaper: boolean }
export function finishKind(turn: { failed: boolean; durationMs: number }): 1 | 2 | 5
export function shaderValues(state: {
  palette: Palette
  scheme: 'dark' | 'light' | 'auto'
  phase: Phase
  tools: number
  contextPercent: number | null
  rimTone: RimTone
  aura: number
  pulse: Pulse
  ripples?: RippleMode | number
  home?: boolean
  wallpaper?: boolean
}): ShaderValues
export function spinnerTempo(mode: SpinnerMode): { lead: number; turn: number }
export function crystalFor(palette: Palette, mode: SpinnerMode): string
