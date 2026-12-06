// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: spend limit, quota colours, session and recent speeds, cache-miss text, off-grid select values.
// Modified 2026-12-06: clockText and cacheLeftShort; the text in the chosen language.
export const WINDOW_MS: Record<'five_hour' | 'seven_day', number>
export function spanText(ms: number): string
export function limitEstimate(percentUsed: number, resetsAt: number | undefined, now: number, windowMs: number): string
export type UsageSum = { input: number; cacheRead: number; cacheWrite: number; output: number }
export function sumUsage(
  entries: readonly { input_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number; output_tokens?: number }[] | undefined,
): UsageSum
export function hitRate(cacheRead: number, inputTotal: number): number | null
export function cacheLeft(expiresAt: number | undefined, now: number): string
export function clockText(left: number): string
export function cacheLeftShort(expiresAt: number | undefined, now: number): string
export type StepCounts = { input: number; cacheWrite: number; cacheRead: number; output: number }
/** `streamOut` / `streamMs`: the main conversation's timed output and streamed time; absent in older stored books. */
export type Split = { main: StepCounts; sub: StepCounts; tps: number[]; streamOut?: number; streamMs?: number }
export const EMPTY_SPLIT: Split
export function addStep(
  split: Split,
  isMain: boolean,
  usage: { input_tokens: number; cache_creation_input_tokens: number; cache_read_input_tokens: number; output_tokens: number },
  tps: number | null,
  streamMs?: number | null,
): Split
export function countList(c: StepCounts): number[]
export function recentSpeed(tps: readonly number[], n?: number): number | null
export function sessionSpeed(split: Split): number | null
export function quotaLabel(kind: string): string
export function quotaColor(percentUsed: number): 'error' | 'warning' | undefined
export function quotaLine(kind: string, percentUsed: number, resetsAt: number | undefined, now: number): string
export function missText(causes: readonly string[] | undefined): string | null
export function withValue(steps: readonly string[], value: string): readonly string[]
