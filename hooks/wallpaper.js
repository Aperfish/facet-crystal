// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Wallpaper Beta: opacity, blur, dim and the conversation scrim)
// Modified 2026-12-05: new file; Prism's wallpaper layers (page, picture at an opacity under
// a blur, a dim veil, a scrim over the conversation) composed as one pure-vector Backdrop
// scene around the SVG tools/vectorize_wallpaper.py redraws from a local picture.

/** What `Svg` takes at most, in characters. */
export const WALL_LIMIT = 131_072

/** What the vectorized picture may be, leaving room for the layers around it. */
export const WALL_SOURCE_LIMIT = 120_000

/**
 * Prism's ranges and defaults (vendor/wallpaper/wallpaper-client.js): opacity of the
 * picture, its blur in px, the dim veil, and the conversation scrim (`convOverlay`), where
 * null means the scheme's default.
 */
export const WALL_RANGES = {
  opacity: { min: 0.05, max: 0.85, initial: 0.28 },
  blur: { min: 0, max: 24, initial: 4 },
  dim: { min: 0, max: 0.85, initial: 0.45 },
  scrim: { min: 0, max: 1, initial: null },
}

/** Prism's `convOverlay` when unset: 52% over a dark page, 66% over a light one. */
export const DEFAULT_SCRIM = { dark: 0.52, light: 0.66 }

/** Prism's veil colors: rgba(8,10,14) dark, rgba(246,248,252) light. */
const VEIL = { dark: '#080a0e', light: '#f6f8fc' }

/** The page under the picture when the caller gives none. */
const PAGE = { dark: '#0b0b0e', light: '#f4f7fb' }

function clamp(v, min, max, fallback) {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN

  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

/** The settings clamped to Prism's ranges; scrim stays null when unset. */
export function wallSettings(partial = {}) {
  const p = partial !== null && typeof partial === 'object' ? partial : {}
  const r = WALL_RANGES

  return {
    opacity: clamp(p.opacity, r.opacity.min, r.opacity.max, r.opacity.initial),
    blur: clamp(p.blur, r.blur.min, r.blur.max, r.blur.initial),
    dim: clamp(p.dim, r.dim.min, r.dim.max, r.dim.initial),
    scrim: p.scrim === null || p.scrim === undefined ? null : clamp(p.scrim, r.scrim.min, r.scrim.max, null),
  }
}

/**
 * One `/facet wallpaper <key> <n>` value as a setting: opacity, dim and scrim in percent,
 * blur in px. Undefined for an unknown key or a number out of range.
 */
export function settingFromCommand(key, text) {
  if (!Object.hasOwn(WALL_RANGES, key)) return undefined
  const n = Number(text)
  if (String(text).trim() === '' || !Number.isFinite(n)) return undefined
  const { min, max } = WALL_RANGES[key]
  const value = key === 'blur' ? n : n / 100

  return value < min - 1e-9 || value > max + 1e-9 ? undefined : Math.round(value * 1000) / 1000
}

/** The vectorized picture's viewBox size, grain and inner markup, or undefined. */
export function parseWallpaper(text) {
  if (typeof text !== 'string' || text.length > WALL_SOURCE_LIMIT) return undefined
  const m = /^\s*<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/.exec(text)
  if (m === null) return undefined
  const vb = /\bviewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(m[1])
  if (vb === null) return undefined
  const [x, y, width, height] = vb.slice(1).map(Number)
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return undefined
  const grain = Number(/\bdata-grain="(\d+(?:\.\d+)?)"/.exec(m[1])?.[1] ?? 0)
  const body = m[2].trim()
  if (/<\/?svg\b/i.test(body)) return undefined

  return { x, y, width, height, grain, body }
}

/** Words the engine refuses in a Backdrop's Svg, and comments, which the brief leaves out. */
const FORBIDDEN = [
  [/data:/i, 'a data: URL'],
  [/base64/i, 'base64'],
  [/<image\b/i, '<image>'],
  [/feImage/i, 'feImage'],
  [/foreignObject/i, 'foreignObject'],
  [/<script\b/i, '<script>'],
  [/@font-face/i, '@font-face'],
  [/@import/i, '@import'],
  [/image-set\(/i, 'image-set()'],
  [/\bsrc\(/i, 'src()'],
  [/cross-fade\(/i, 'cross-fade()'],
  [/<\?/, '<?'],
  [/<!DOCTYPE/i, 'a DOCTYPE'],
  [/<!ENTITY/i, 'an ENTITY'],
  [/CDATA/i, 'CDATA'],
  [/<!--/, 'a comment'],
  [/\/\*/, 'a CSS comment'],
  [/href/i, 'href'],
  [/url\((?!#[A-Za-z][\w-]*\))/i, 'a url() that is not a local #fragment'],
  [/\\/, 'a backslash'],
  [/&(?!(?:amp|lt|gt|quot|apos);)/, 'a character reference'],
  // eslint-disable-next-line no-control-regex
  [/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/, 'a control character'],
  [/\son[a-z]+\s*=/i, 'an event handler'],
  [/<(?:animate|set)\b[^>]*attributeName="[^"]*href/i, 'SMIL on an href'],
]

/** A tag the engine reads as plain: a name, then attributes that all have a quoted value. */
const PLAIN_TAG = /^<\/?[A-Za-z][\w:-]*(?:\s+[A-Za-z_:][\w:.-]*="[^"<>]*")*\s*\/?>$/

/** Why the engine would refuse this Svg source, as a list; empty when it would draw. */
export function wallpaperProblems(svg) {
  if (typeof svg !== 'string') return ['not text']
  const problems = []
  if (svg.length > WALL_LIMIT) problems.push(`${svg.length} characters, over ${WALL_LIMIT}`)
  if (!/^<svg\b[^>]*>[\s\S]*<\/svg>$/.test(svg)) problems.push('not one <svg> element')
  for (const [re, what] of FORBIDDEN) {
    if (re.test(svg)) problems.push(`holds ${what}`)
  }
  // Styles hold no elements and must close; the rest is tags and plain text.
  const styles = svg.match(/<style\b[^>]*>[\s\S]*?(?:<\/style>|$)/gi) ?? []
  for (const style of styles) {
    if (!style.endsWith('</style>')) problems.push('a <style> with no end tag')
    else if (/</.test(style.slice(style.indexOf('>') + 1, -'</style>'.length))) problems.push('an element inside <style>')
  }
  const rest = svg.replace(/(<style\b[^>]*>)[\s\S]*?<\/style>/gi, '$1</style>')
  for (const tag of rest.match(/<[^>]*>?/g) ?? []) {
    if (!PLAIN_TAG.test(tag)) {
      problems.push(`a tag the engine would refuse: ${tag.slice(0, 40)}`)
      break
    }
  }

  return problems
}

function n(v) {
  return String(Math.round(v * 1000) / 1000)
}

/** The rules for one mode: page, veil and scrim colors and the two strengths. */
function modeRules(mode, s, page) {
  const scrim = s.scrim ?? DEFAULT_SCRIM[mode]

  return `.page { fill: ${page[mode]}; }
.veil { fill: ${VEIL[mode]}; opacity: ${n(s.dim)}; }
.scrim { opacity: ${n(scrim)}; }
.ink { stop-color: ${page[mode]}; }`
}

/**
 * The Backdrop scene: the page, the picture at `opacity` under a blur, the dim veil, and a
 * scrim of the page color over the conversation's column, strongest in the middle and
 * fading toward the sidebar and the right edge, as Prism's `convOverlay` darkens the
 * conversation seat alone. `scheme` 'light' lays pale veils; 'auto' follows the app's mode.
 * Undefined when the picture does not parse or the result would be refused.
 */
export function composeWallpaper(text, settings, options = {}) {
  const wall = parseWallpaper(text)
  if (wall === undefined) return undefined
  const s = wallSettings(settings)
  const scheme = options.scheme === 'dark' || options.scheme === 'light' ? options.scheme : 'auto'
  const page = {
    dark: /^#[0-9a-f]{3,8}$/i.test(options.pageDark ?? '') ? options.pageDark : PAGE.dark,
    light: /^#[0-9a-f]{3,8}$/i.test(options.pageLight ?? '') ? options.pageLight : PAGE.light,
  }
  const { x, y, width: w, height: h } = wall
  // The picture's own facets need a little blur to melt, whatever the setting.
  const floor = wall.grain > 0 ? wall.grain * 0.25 : 3
  const sigma = Math.sqrt(s.blur * s.blur + floor * floor)
  const rules =
    scheme === 'auto'
      ? `${modeRules('dark', s, page)}
@media (prefers-color-scheme: light) {
${modeRules('light', s, page)}
}`
      : modeRules(scheme, s, page)
  const name = scheme === 'auto' ? 'wall' : `wall-${scheme}`
  const box = `x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"`
  // The blur's edge pulls in nothing; giving it back full alpha keeps the edge's own color.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x)} ${n(y)} ${n(w)} ${n(h)}" preserveAspectRatio="xMidYMid slice" data-scene="${name}">
<style>
${rules}
</style>
<defs>
<filter id="facet-wall-blur" filterUnits="userSpaceOnUse" ${box} color-interpolation-filters="sRGB">
<feGaussianBlur stdDeviation="${n(sigma)}"/>
<feComponentTransfer><feFuncA type="table" tableValues="1 1"/></feComponentTransfer>
</filter>
<linearGradient id="facet-wall-scrim" x1="0" y1="0" x2="1" y2="0">
<stop class="ink" offset="0" stop-opacity="0.3"/>
<stop class="ink" offset="0.22" stop-opacity="0.8"/>
<stop class="ink" offset="0.42" stop-opacity="1"/>
<stop class="ink" offset="0.74" stop-opacity="1"/>
<stop class="ink" offset="0.92" stop-opacity="0.8"/>
<stop class="ink" offset="1" stop-opacity="0.35"/>
</linearGradient>
</defs>
<rect class="page" ${box}/>
<g opacity="${n(s.opacity)}" filter="url(#facet-wall-blur)">
${wall.body}
</g>
<rect class="veil" ${box}/>
<rect class="scrim" ${box} fill="url(#facet-wall-scrim)"/>
</svg>`

  return wallpaperProblems(svg).length === 0 ? svg : undefined
}
