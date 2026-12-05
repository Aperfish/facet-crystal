// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: Obsidian Prism conic ring SVG builders, step-list, silent-task and background-wait helpers.

export type RingState = 'running' | 'waiting' | 'done' | 'pending' | 'error'
export type RingPalette = 'warm' | 'obsidian'
export type RingVariant = 'default' | 'subagent'
export type StepStatus = 'completed' | 'in_progress' | 'pending'
export type StepItem = { label: string; status: StepStatus; isBlocked: boolean }

export const RING_STATES: readonly RingState[]
export const RING_PALETTES: Record<RingPalette, Record<string, unknown>>
export function ringAnimated(state: RingState): boolean
export function ringAlt(state: RingState): 'running' | 'waiting' | 'done' | 'pending' | 'failed'
export function isSilentTaskTool(tool: string): boolean
export function statusRingSvg(
  state: RingState,
  opts?: { size?: number; turn?: number; mode?: string; palette?: RingPalette; variant?: RingVariant },
): string
export function isBackgroundWaitTool(tool: string, input: unknown): boolean
export function normalizeStepStatus(status: unknown): StepStatus
export function extractStepItems(tool: string, output: unknown): StepItem[] | null
export function stepRingState(item: Pick<StepItem, 'status' | 'isBlocked'>, waitingBg?: boolean): RingState
export function summarizeSteps(
  items: ReadonlyArray<Pick<StepItem, 'status' | 'isBlocked'>>,
  waitingBg?: boolean,
): { completed: number; total: number; state: RingState }
