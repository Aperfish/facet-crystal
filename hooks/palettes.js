// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (original palettes, style.css)
// Modified 2026-12-04: palette values extracted from Obsidian Prism's style.css
// (`data-ag-cs-palette` obsidian / warm, dark and light presets) and mapped onto
// the Claude desktop design-system anchors.
// Modified 2026-12-04: a smoked-glass tint per mode for the frosted panels.
// Modified 2026-12-05: surfaces spread into distinct steps (four in dark, three in light,
// where the design system paints surface-2 and surface-3 alike).
// Modified 2026-12-05: accent tones, corner presets and a code theme per look, for /facet accent|corner.

/** One mode of a palette, in Prism's own variable names where they exist. */
export const MODES = {
  // Prism `obsidian` palette, dark — "Obsidian Dark"
  obsidianDark: {
    label: 'Obsidian Dark',
    gray: {
      anchors: {
        // Four smoked-obsidian steps: page, card, panel, menu.
        'surface-0': '#09090b', // --background, a shade deeper
        'surface-1': '#111116', // --card
        'surface-2': '#18181f', // --secondary
        'surface-3': '#242430', // menus and borders sit a step above the panels
        'text-primary': '#f2f2f5', // --foreground
        'text-secondary': '#c4c4ce', // --secondary-foreground
        'text-muted': '#8a8a98', // --muted-foreground
      },
    },
    roles: { accent: '#669df6', danger: '#e5534b', success: '#50a37b', warning: '#f2b84b', pro: '#9b72cb' },
    bubble: '#17171a', // --ag-cs-bubble (#FFFFFF0D) over --background
    glassTint: '#0e0e13', // smoked obsidian, a touch cooler than --card
  },
  // Prism `obsidian` palette, light — "Daylight Crystal"
  daylightCrystal: {
    label: 'Daylight Crystal',
    gray: {
      anchors: {
        // Light mode paints surface-2 and surface-3 one gray, so three steps: page, card, panel.
        'surface-0': '#e8eef6',
        'surface-1': '#f4f7fb', // --background
        'surface-2': '#ffffff', // --card
        'text-primary': '#0f172a',
        'text-secondary': '#334155',
        'text-muted': '#4b5b73',
      },
    },
    roles: { accent: '#2563eb', danger: '#dc2626', success: '#059669', warning: '#d97706', pro: '#7c4dbd' },
    bubble: '#eaf1fb',
    glassTint: '#eef3fa', // frosted daylight, from --background toward --card
  },
  // Prism `warm` palette, dark — "Warm Charcoal"
  warmCharcoal: {
    label: 'Warm Charcoal',
    gray: {
      anchors: {
        'surface-0': '#121110',
        'surface-1': '#1a1917',
        'surface-2': '#22201d',
        'surface-3': '#2e2b27',
        'text-primary': '#f2efe9',
        'text-secondary': '#cec8bc',
        'text-muted': '#a39e93',
      },
    },
    roles: { accent: '#d97757', danger: '#e5534b', success: '#56a87e', warning: '#e5a93b', pro: '#9b72cb' },
    bubble: '#201f1d',
    glassTint: '#181715', // smoked charcoal, warm
  },
  // Prism `warm` palette, light — "Warm Alabaster"
  warmAlabaster: {
    label: 'Warm Alabaster',
    gray: {
      anchors: {
        'surface-0': '#ede8dd',
        'surface-1': '#f6f4ee',
        'surface-2': '#ffffff',
        'text-primary': '#1c1814',
        'text-secondary': '#3f3830',
        'text-muted': '#574f45',
      },
    },
    roles: { accent: '#c25934', danger: '#dc2626', success: '#15803d', warning: '#d97706', pro: '#7c5cb0' },
    bubble: '#efece2',
    glassTint: '#f3efe6', // frosted alabaster
  },
}

/**
 * The looks the person can pick. A pair follows the app's light/dark mode;
 * a single one pins its mode.
 */
export const LOOKS = {
  obsidian: { label: 'Obsidian (auto)', dark: 'obsidianDark', light: 'daylightCrystal', scene: 'obsidian' },
  warm: { label: 'Warm (auto)', dark: 'warmCharcoal', light: 'warmAlabaster', scene: 'warm' },
  'obsidian-dark': { label: 'Obsidian Dark', dark: 'obsidianDark', scene: 'obsidian' },
  'daylight-crystal': { label: 'Daylight Crystal', light: 'daylightCrystal', scene: 'obsidian' },
  'warm-charcoal': { label: 'Warm Charcoal', dark: 'warmCharcoal', scene: 'warm' },
  'warm-alabaster': { label: 'Warm Alabaster', light: 'warmAlabaster', scene: 'warm' },
}

export const DEFAULT_LOOK = 'obsidian'

/**
 * Accent tones the person can lay over a look (`/facet accent <tone>`): `follow` keeps the
 * look's own accent; the rest are one hue each, a lighter value for dark mode and a deeper
 * one for light mode so text in the accent keeps its contrast on either canvas.
 */
export const ACCENT_TONES = {
  follow: { label: '跟随主题', dark: null, light: null },
  cobalt: { label: '钴蓝', dark: '#669df6', light: '#2563eb' },
  iris: { label: '鸢尾紫', dark: '#a78bfa', light: '#6d4fc2' },
  amber: { label: '琥珀', dark: '#f2b84b', light: '#b45309' },
  mono: { label: '素灰', dark: '#c4c4ce', light: '#3f3f4a' },
}

/**
 * Corner presets (`/facet corner <preset>`): the radius of the person's message bubble and
 * of a tool row, in px. `balanced` is Prism's own (bubble 16, --ag-cs-r-md 6).
 */
export const CORNER_PRESETS = {
  sharp: { label: '利落', bubble: 10, toolRow: 4 },
  balanced: { label: '均衡', bubble: 16, toolRow: 6 },
  soft: { label: '圆润', bubble: 22, toolRow: 10 },
}

export const DEFAULT_ACCENT = 'follow'
export const DEFAULT_CORNER = 'balanced'

/**
 * A code-highlighting theme to pair with each mode, for a theme's `codeTheme`. The engine
 * types it as a free name ("a surface keeps its own for a name it does not offer") and
 * lists none, so these are the common highlighter names; the desktop's own list needs
 * checking on screen.
 */
export const CODE_THEMES = {
  obsidian: { dark: 'github-dark-dimmed', light: 'github-light' },
  warm: { dark: 'vitesse-dark', light: 'vitesse-light' },
}
