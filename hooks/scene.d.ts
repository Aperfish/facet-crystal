// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: pinned scenes, the following ones, and sceneFor.
/** 'obsidian' and 'warm', which follow prefers-color-scheme. */
export const FOLLOW_SCENES: string[]
/** 'obsidian-dark', 'obsidian-light', 'warm-dark', 'warm-light': one mode each. */
export const PINNED_SCENES: string[]
/** Every name sceneSvg draws: the following scenes, then the pinned ones. */
export const SCENE_NAMES: string[]
/** `facet-<palette>-<scheme>` for a pinned mode, `facet-<palette>` for 'auto'. */
export function sceneFor(palette: string, scheme: 'dark' | 'light' | 'auto'): string
export function sceneSvg(name: string): string | undefined
