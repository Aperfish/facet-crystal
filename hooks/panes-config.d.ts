// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: accent, corner and soundTool.
export type FacetConfig = {
  look: string
  hud: boolean
  pets: boolean
  spinner: boolean
  fold: boolean
  toolrows: boolean
  pet: string
  motion: boolean
  glass: number
  blur: number
  rim: string
  aura: number
  sound: boolean
  soundTool: boolean
  accent: string
  corner: string
}
export type ImportResult = { commands: string[]; applied: string[]; rejected: { field: string; reason: string }[] }
export function exportConfig(config: FacetConfig): string
export function parseConfig(
  text: string,
  looks: readonly string[],
  rims: readonly string[],
  accents?: readonly string[],
  corners?: readonly string[],
): ImportResult
export function importSummary(result: ImportResult): string
