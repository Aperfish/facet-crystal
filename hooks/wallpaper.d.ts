// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: new file; the wallpaper scene's settings, parser, checker and composer.
/** Prism's wallpaper settings: opacity 0.05–0.85, blur 0–24 px, dim 0–0.85, scrim 0–1 or null. */
export type WallSettings = { opacity: number; blur: number; dim: number; scrim: number | null }
export type WallSettingKey = keyof WallSettings
export const WALL_LIMIT: number
export const WALL_SOURCE_LIMIT: number
export const WALL_RANGES: Record<WallSettingKey, { min: number; max: number; initial: number | null }>
export const DEFAULT_SCRIM: { dark: number; light: number }
/** Clamped to Prism's ranges; anything missing or bad takes Prism's default. */
export function wallSettings(partial?: Partial<WallSettings> | null): WallSettings
/** `/facet wallpaper <key> <n>`: opacity, dim and scrim in percent, blur in px; undefined out of range. */
export function settingFromCommand(key: string, text: string): number | undefined
export function parseWallpaper(
  text: string,
): { x: number; y: number; width: number; height: number; grain: number; body: string } | undefined
/** Why the engine would refuse this Svg source; empty when it would draw. */
export function wallpaperProblems(svg: string): string[]
/** The composed Backdrop scene, or undefined when the picture is bad or the result too big. */
export function composeWallpaper(
  text: string,
  settings?: Partial<WallSettings> | null,
  options?: { scheme?: 'dark' | 'light' | 'auto'; pageDark?: string; pageLight?: string },
): string | undefined
