// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (original horizon glow and prism spectrum design)
// Modified 2026-12-04: Prism's WebGL2 horizon glow and dot ripple field redrawn
// as a pure-vector SVG with slow CSS motion, for the Claude desktop Backdrop.
// Modified 2026-12-04: horizon moved right, off the sidebar, plus a soft glow
// along the left edge that shows through the frosted sidebar.
// Modified 2026-12-05: page colors follow the palettes' deeper surface-0.
// Modified 2026-12-05: fixed-scheme scenes (obsidian-dark, obsidian-light, warm-dark,
// warm-light) that never flip with prefers-color-scheme, for looks that pin a mode.
// Modified 2026-12-05: wallpaper scenes (wall, wall-dark, wall-light), composed by
// wallpaper.js around a picture vectorized on the user's machine, with the palette's
// own scene in their place when there is no picture.

import { composeWallpaper } from './wallpaper.js'

/** Per palette: page color by mode, the prism spectrum and the glow core. */
const SCENES = {
  obsidian: {
    dark: '#09090b',
    light: '#e8eef6',
    dotDark: '#dae4ff',
    dotLight: '#0f172a',
    // Prism's --ag-prism-cobalt / iris / coral / amber
    spectrum: ['#4285f4', '#9b72cb', '#ea4335', '#fbbc04'],
    core: '#5cc6fc',
  },
  warm: {
    dark: '#121110',
    light: '#ede8dd',
    dotDark: '#f5f0e6',
    dotLight: '#2a2014',
    // Prism warm --_rr ramp
    spectrum: ['#8c3f27', '#d97757', '#f0a37e', '#f6bd60'],
    core: '#f0a37e',
  },
}

/** The scenes that follow the app's mode, by palette. */
export const FOLLOW_SCENES = Object.keys(SCENES)

/** The scenes pinned to one mode, for a look that pins it: `<palette>-<dark|light>`. */
export const PINNED_SCENES = FOLLOW_SCENES.flatMap(palette => [`${palette}-dark`, `${palette}-light`])

/** Every scene this mod draws, as `sceneSvg` takes it (the Backdrop's scene less `facet-`). */
export const SCENE_NAMES = [...FOLLOW_SCENES, ...PINNED_SCENES]

/** The wallpaper scenes: `wall` follows the app's mode, the others pin one. */
export const WALL_SCENES = ['wall', 'wall-dark', 'wall-light']

/** Whether a Backdrop scene name (with or without `facet-`) is a wallpaper scene. */
export function isWallScene(name) {
  return WALL_SCENES.includes(String(name).replace(/^facet-/, ''))
}

/** The Backdrop scene for the wallpaper and a pinned mode, or the following one for 'auto'. */
export function wallSceneFor(scheme) {
  return scheme === 'dark' || scheme === 'light' ? `facet-wall-${scheme}` : 'facet-wall'
}

/** The Backdrop scene for a palette and a pinned mode, or the following one for 'auto'. */
export function sceneFor(palette, scheme) {
  const base = Object.hasOwn(SCENES, palette) ? palette : 'obsidian'

  return scheme === 'dark' || scheme === 'light' ? `facet-${base}-${scheme}` : `facet-${base}`
}

/** The rules for one mode: the page, the dot field and the glow's strength. */
function modeRules(s, mode) {
  return mode === 'light'
    ? `.base { fill: ${s.light}; }
.dots { opacity: 0.06; }
.dot { fill: ${s.dotLight}; }
.halo { opacity: 0.45; animation: breathe-light 14s ease-in-out infinite alternate; }
.rim { opacity: 0.9; animation: drift 36s ease-in-out infinite alternate; }
.bloom { opacity: 0.28; }
.edge { opacity: 0.45; animation: breathe-light 18s ease-in-out infinite alternate-reverse; }`
    : `.base { fill: ${s.dark}; }
.dots { opacity: 0.05; }
.dot { fill: ${s.dotDark}; }
.halo { opacity: 0.85; animation: breathe 14s ease-in-out infinite alternate; }
.rim { opacity: 0.9; animation: drift 36s ease-in-out infinite alternate; }
.bloom { opacity: 0.45; }
.edge { opacity: 0.9; animation: breathe 18s ease-in-out infinite alternate-reverse; }`
}

/**
 * A wallpaper scene: the picture composed with its settings over the palette's page, or
 * the palette's own scene in the same mode when there is no picture or it would be refused.
 */
function wallSvg(name, wall) {
  const scheme = name === 'wall' ? 'auto' : name.slice('wall-'.length)
  const palette = typeof wall?.palette === 'string' && Object.hasOwn(SCENES, wall.palette) ? wall.palette : 'obsidian'
  const s = SCENES[palette]
  const composed =
    typeof wall?.svg === 'string'
      ? composeWallpaper(wall.svg, wall.settings, { scheme, pageDark: s.dark, pageLight: s.light })
      : undefined

  return composed ?? sceneSvg(scheme === 'auto' ? palette : `${palette}-${scheme}`)
}

/**
 * The scene's SVG markup, or undefined for a name this mod does not draw. A wallpaper
 * scene takes `wall`: the vectorized picture, its settings and the palette for the page.
 */
export function sceneSvg(name, wall) {
  if (WALL_SCENES.includes(name)) return wallSvg(name, wall)
  const match = /^([a-z]+)(?:-(dark|light))?$/.exec(String(name))
  const s = match === null ? undefined : Object.hasOwn(SCENES, match[1]) ? SCENES[match[1]] : undefined
  if (s === undefined) return undefined
  const pinned = match[2]
  const [c0, c1, c2, c3] = s.spectrum
  // A pinned scene draws one mode; a following one switches on prefers-color-scheme.
  const rules =
    pinned === undefined
      ? `${modeRules(s, 'dark')}
@media (prefers-color-scheme: light) {
${modeRules(s, 'light')}
}`
      : modeRules(s, pinned)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" data-scene="${name}">
<style>
${rules}
@keyframes breathe { from { opacity: 0.7; } to { opacity: 0.95; } }
@keyframes breathe-light { from { opacity: 0.35; } to { opacity: 0.5; } }
@keyframes drift { from { transform: translateX(-70px); } to { transform: translateX(70px); } }
</style>
<defs>
<radialGradient id="facet-halo" cx="50%" cy="100%" r="62%">
<stop offset="0" stop-color="${s.core}" stop-opacity="0.32"/>
<stop offset="0.45" stop-color="${c1}" stop-opacity="0.14"/>
<stop offset="1" stop-color="${c0}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="facet-edge" cx="50%" cy="50%" r="50%">
<stop offset="0" stop-color="${c1}" stop-opacity="0.22"/>
<stop offset="0.5" stop-color="${c0}" stop-opacity="0.08"/>
<stop offset="1" stop-color="${c0}" stop-opacity="0"/>
</radialGradient>
<linearGradient id="facet-spectrum" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="${c0}" stop-opacity="0"/>
<stop offset="0.24" stop-color="${c0}"/>
<stop offset="0.5" stop-color="${c1}"/>
<stop offset="0.75" stop-color="${c2}"/>
<stop offset="0.92" stop-color="${c3}"/>
<stop offset="1" stop-color="${c3}" stop-opacity="0"/>
</linearGradient>
<pattern id="facet-dots" width="28" height="28" patternUnits="userSpaceOnUse">
<circle class="dot" cx="14" cy="14" r="1.1"/>
</pattern>
<filter id="facet-blur" x="-20%" y="-200%" width="140%" height="500%">
<feGaussianBlur stdDeviation="22"/>
</filter>
</defs>
<rect class="base" width="1600" height="1000"/>
<rect class="dots" width="1600" height="1000" fill="url(#facet-dots)"/>
<ellipse class="halo" cx="960" cy="1010" rx="1050" ry="430" fill="url(#facet-halo)"/>
<ellipse class="edge" cx="0" cy="620" rx="420" ry="760" fill="url(#facet-edge)"/>
<g class="rim">
<ellipse class="bloom" cx="960" cy="1040" rx="760" ry="120" fill="none" stroke="url(#facet-spectrum)" stroke-width="36" filter="url(#facet-blur)"/>
<ellipse cx="960" cy="1040" rx="760" ry="120" fill="none" stroke="url(#facet-spectrum)" stroke-width="2.5" opacity="0.8"/>
</g>
</svg>`
}
