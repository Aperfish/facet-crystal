// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: pinned scenes, the following ones, and sceneFor.
// Modified 2026-12-05: wallpaper scenes, wallSceneFor and isWallScene.
import type { WallSettings } from './wallpaper.js'
/** 'obsidian' and 'warm', which follow prefers-color-scheme. */
export const FOLLOW_SCENES: string[]
/** 'obsidian-dark', 'obsidian-light', 'warm-dark', 'warm-light': one mode each. */
export const PINNED_SCENES: string[]
/** Every name sceneSvg draws: the following scenes, then the pinned ones. */
export const SCENE_NAMES: string[]
/** `facet-<palette>-<scheme>` for a pinned mode, `facet-<palette>` for 'auto'. */
export function sceneFor(palette: string, scheme: 'dark' | 'light' | 'auto'): string
/** 'wall' (follows the app's mode), 'wall-dark', 'wall-light'; not in SCENE_NAMES. */
export const WALL_SCENES: string[]
/** Whether a scene name, with or without `facet-`, is a wallpaper scene. */
export function isWallScene(name: string): boolean
/** `facet-wall-<scheme>` for a pinned mode, `facet-wall` for 'auto'. */
export function wallSceneFor(scheme: 'dark' | 'light' | 'auto'): string
/** What a wallpaper scene draws: the vectorized SVG text, its settings, the palette for the page. */
export type WallInput = { svg?: string; settings?: Partial<WallSettings> | null; palette?: string }
/**
 * The scene's markup, or undefined for a name this mod does not draw. A wallpaper scene
 * with no usable `wall` draws the palette's own scene in the same mode.
 */
export function sceneSvg(name: string, wall?: WallInput): string | undefined
