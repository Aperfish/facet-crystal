// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: inks per scheme, unique ids, the context-breakdown bar and legend squares.
import type { LookName, Mode } from './palettes.js'

export type Ink = {
  track: string
  text: string
  /** Input, cache write, cache read, output. */
  parts: readonly string[]
  accent: string
  good: string
  mid: string
  bad: string
  pro: string
}
export type SchemeInk = { dark: Ink; light: Ink }
export type BreakdownCategory = { id?: string; name: string; tokens: number; kind: 'used' | 'free' | 'buffer' | 'deferred' }
export type BreakdownRow = { cls: string; name: string; tokens: number; kind: string; dark: string; light: string; opacity: number }
/** Class → [dark colour, light colour, opacity?]. */
export type StackColors = Record<string, readonly [string, string, number?]>

export const PART_LABELS: readonly string[]
export function modeInk(mode: Mode): Ink
export function lookInk(look: LookName | string): SchemeInk
export function svgId(prefix?: string): string
export function segmentSvg(counts: readonly number[], ink: SchemeInk, id?: string, width?: number): string
export function stackSvg(rows: readonly { tokens: number; cls: string }[], max: number, colors: StackColors, id?: string, width?: number): string
export function squareSvg(dark: string, light: string, opacity?: number, id?: string): string
export function hitRingSvg(percent: number | null, ink: SchemeInk, id?: string): string
export function sparkSvg(values: readonly number[], ink: SchemeInk, width?: number, height?: number, id?: string): string
export function swatchSvg(mode: Mode): string
export function breakdownRows(categories: readonly BreakdownCategory[] | undefined, ink: SchemeInk): { rows: BreakdownRow[]; colors: StackColors }
