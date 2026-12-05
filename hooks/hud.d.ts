// SPDX-License-Identifier: GPL-3.0-only
import type { Palette, Telemetry } from '../types'

export const SPECTRUM: Record<Palette, readonly [string, string, string, string]>
export const ACCENT: Record<Palette, string>
export const EMPTY_TELEMETRY: Telemetry
export function formatTokens(n: number): string
export const MIN_STREAM_MS: number
export function streamSpeed(output: number, firstAt: number | undefined | null, endAt: number): number | null
export const WINDOW_LENGTH_MS: { five_hour: number; seven_day: number }
export function paceDelta(percentUsed: number, resetsAt: number | undefined | null, now: number, windowMs: number): number | null
export function formatLeft(ms: number): string
export function pillSegments(t: Telemetry): string[]
export function ringSvg(percent: number | null, palette: Palette): string
export function rimSvg(palette: Palette, isWorking: boolean): string
export function crystalSvg(palette: Palette): string
