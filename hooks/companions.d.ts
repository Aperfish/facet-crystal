// SPDX-License-Identifier: GPL-3.0-only
export type CompanionPalette = 'obsidian' | 'warm'
export type CompanionMode = 'idle' | 'working' | 'done'

/** The drawing's size in CSS px. */
export const COMPANION_SIZE: { width: number; height: number }

/** Shard and Mochi as one SVG string, to sit on top of the message box. */
export function companionsSvg(options?: { palette?: CompanionPalette; mode?: CompanionMode }): string
