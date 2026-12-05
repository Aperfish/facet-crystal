// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: the running dot's breathing ring and a hover group per fold bar.
import type { Palette } from '../types'

export type FoldText = { kind: 'text'; text: string }
export type FoldCode = {
  kind: 'code'
  /** Which long block of the message, from 0. */
  index: number
  language: string
  open: string
  body: string[]
  close: string
}

export const MIN_FOLD_LINES: number
export const FOLDED_LINES: number
export const FOLD_ACCENT: Record<Palette, string>
export function foldPlan(text: string): Array<FoldText | FoldCode>
export function fenceText(block: FoldCode, isFolded: boolean): string
export function foldLabel(block: FoldCode, isFolded: boolean): string
export function foldBadge(block: FoldCode): string
export function remember(set: Set<string>, id: string, cap?: number): void
export const OUTPUT_FOLD_LINES: number
export const OUTPUT_SHOWN_LINES: number
export function foldOutput(text: string): { count: number; folded: string } | null
export function elapsed(ms: number): string
export function dotSvg(color: string, isRunning?: boolean): string
export function hoverScope(id: string): string
export function outputText(
  tool: string,
  output: unknown,
): { text: string; withText: (text: string) => unknown } | null
