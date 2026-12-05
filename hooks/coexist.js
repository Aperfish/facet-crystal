// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Modified 2026-12-05: new file. Facet beside a backdrop mod, such as Anthropic's theme-examples:
// the other mod keeps its backdrop, and Facet dresses it with its colors, style and sound.

/**
 * Mods that set a backdrop alone. A session has one theme, and a set is the whole of it, so
 * Facet adds its own part to their sets instead of replacing them.
 */
export const BACKDROP_PLUGINS = ['theme-examples', 'desktop-themes']

/** theme-examples' own names for a fireworks show, which is never a choice to re-apply. */
const SHOW_SUFFIXES = ['--fireworks-a', '--fireworks-b']
const NIGHT_ID = 'fireworks-night'

/** The scene a backdrop names, under either key a mod may give it. */
export function sceneOf(backdrop) {
  if (backdrop === null || typeof backdrop !== 'object') return undefined
  if (typeof backdrop.scene === 'string') return backdrop.scene
  if (typeof backdrop.id === 'string') return backdrop.id

  return undefined
}

/**
 * Another mod's set, dressed with Facet's part: their backdrop, glass and mode stand; Facet
 * adds its colors and its style, its sound where theirs brings none, and its pinned mode
 * where theirs names none.
 */
export function dressBackdrop(theirs, ours) {
  const dressed = { ...theirs }
  if (ours.colors !== undefined) dressed.colors = ours.colors
  if (ours.style !== undefined) dressed.style = ours.style
  if (theirs.sound === undefined && ours.sound !== undefined) dressed.sound = ours.sound
  if (theirs.overrideColorScheme === undefined && ours.overrideColorScheme !== undefined) {
    dressed.overrideColorScheme = ours.overrideColorScheme
  }

  return dressed
}

/**
 * The /custom-theme arguments that show a scene again for this session alone, or undefined
 * for a scene that is no choice (a fireworks show, its night sky).
 */
export function replayArgs(scene) {
  if (typeof scene !== 'string' || scene === '' || scene === NIGHT_ID) return undefined
  if (SHOW_SUFFIXES.some(suffix => scene.endsWith(suffix))) return undefined
  if (!/^[a-z0-9-]+$/.test(scene)) return undefined

  return `${scene} session`
}
