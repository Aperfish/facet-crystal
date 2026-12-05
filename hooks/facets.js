// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (message bubble, smoked-obsidian surfaces, graphite keycaps,
// prism spectrum and corner scales from style.css)
// Modified 2026-12-05: new file; Prism's faceted "Smoked Obsidian" surfaces redrawn as
// nine-slice vector fills for the conversation's own rows: a chamfered user bubble with a
// top highlight facet, inner bevel and gradient sheen in three bubble styles (classic, prism,
// aura), and a graphite keycap tool row.

import { ACCENT_TONES, MODES } from './palettes.js'

/** The bubble styles `/facet bubble` offers. `classic` is the default. */
export const BUBBLE_STYLES = ['classic', 'prism', 'aura']
export const DEFAULT_BUBBLE = 'classic'

/**
 * Chamfer per corner preset, in points: how far each corner is cut back along both sides.
 * About half the preset's radius, so a cut corner reads as large as the rounded one it
 * replaces (sharp/balanced/soft bubble 10/16/22 → 5/8/11, tool row 4/6/10 → 2/3/5).
 */
export const CHAMFERS = {
  sharp: { bubble: 5, toolRow: 2 },
  balanced: { bubble: 8, toolRow: 3 },
  soft: { bubble: 11, toolRow: 5 },
}

/** Prism's spectrum (`--ag-prism-cobalt|iris|coral|amber`, style.css :root), left to right. */
const SPECTRUM = ['#4285f4', '#9b72cb', '#ea4335', '#fbbc04']

/**
 * The bubble's drop shadow per scheme, the same tones register.tsx uses today:
 * Prism's `0 6px 20px -10px #00000070` on dark, a faint cool-navy or warm-brown on light.
 * A look that follows the app's mode gets one style for both, so it takes the light tone a
 * touch stronger.
 */
const SHADOWS = {
  obsidian: { dark: '#00000059', light: '#0f172a14', auto: '#0f172a1f' },
  warm: { dark: '#00000059', light: '#3b2a1a14', auto: '#3b2a1a1f' },
}

/**
 * Translucent tones that no design token gives (tokens carry no alpha of their own choosing):
 * - highlight: Prism's `inset 0 1px 0 #FFFFFF0F` on dark, `#FFF` on light;
 * - shade: the lower chamfers' shadowed facets;
 * - keyTop / keyBottom: the graphite keycap's specular top and depth line (`--_sp`, kbd light);
 * - keyShadow: `--_ks2`'s `0 1px 4px`.
 * `auto` must read on both: white and black at alphas that show on one and stay quiet on the other.
 */
const TONES = {
  dark: { highlight: '#ffffff12', shade: '#00000038', keyTop: '#ffffff17', keyBottom: '#0000004d', keyShadow: '#00000073' },
  light: { highlight: '#ffffffd9', shade: '#0f172a0f', keyTop: '#ffffffef', keyBottom: '#0f172a1f', keyShadow: '#0f172a1a' },
  auto: { highlight: '#ffffff1f', shade: '#0000001f', keyTop: '#ffffff26', keyBottom: '#00000033', keyShadow: '#0f172a24' },
}

const MODE_OF = {
  obsidian: { dark: 'obsidianDark', light: 'daylightCrystal' },
  warm: { dark: 'warmCharcoal', light: 'warmAlabaster' },
}

/** `#rrggbb` + a two-digit alpha. */
function alpha(hex, a) {
  return `${hex.slice(0, 7)}${a}`
}

/** The look's accent as a raw color, following `/facet accent` where a tone is set. */
function accentOf(palette, scheme, accent) {
  const tone = ACCENT_TONES[accent] ?? ACCENT_TONES.follow
  // One style serves both modes on an auto look: take the dark value, the lighter of the two,
  // which tints a light bubble gently too.
  const mode = scheme === 'light' ? 'light' : 'dark'

  return tone[mode] ?? MODES[MODE_OF[palette][mode]].roles.accent
}

const r = n => Math.round(n * 100) / 100

/**
 * The octagon of a w×h box with corners chamfered by c, inset by d (perpendicular to every
 * side), as its eight points clockwise from the top edge's left end.
 */
function octagon(w, h, c, d) {
  const k = c + d * (Math.SQRT2 - 1)

  return [
    [k, d], [w - k, d], [w - d, k], [w - d, h - k],
    [w - k, h - d], [k, h - d], [d, h - k], [d, k],
  ].map(([x, y]) => [r(x), r(y)])
}

const path = (points, close = true) => `M${points.map(([x, y]) => `${x} ${y}`).join('L')}${close ? 'Z' : ''}`

/** The part of the octagon (inset by d) above y = b: the top band a sheen fills. */
function topBand(w, c, d, b) {
  const [p0, p1, p2, , , , , p7] = octagon(w, 2 * b + 2 * c, c, d)
  const k = p7[1]

  if (b <= k) {
    // The band ends inside the chamfers: cut it where the chamfers cross y = b.
    const x = r(k + d - b)

    return path([p0, p1, [r(w - x), b], [x, b]])
  }

  return path([p0, p1, p2, [p2[0], b], [p7[0], b], p7])
}

/** A chamfer's bevel face: the strip between the outline inset by d0 and by d1 at corner i (0 top-left … 3 bottom-left). */
function chamferFace(w, h, c, d0, d1, corner) {
  const a = octagon(w, h, c, d0)
  const b = octagon(w, h, c, d1)
  // Each corner's chamfer runs between two consecutive points: TL 7→0, TR 1→2, BR 3→4, BL 5→6.
  const [i, j] = [[7, 0], [1, 2], [3, 4], [5, 6]][corner]

  return path([a[i], a[j], b[j], b[i]])
}

/**
 * The person's message: a chamfered smoked-obsidian bubble.
 * Drawn bottom to top: the opaque body (so it reads over a backdrop), the sheen, the bevel
 * faces, the outer edge, the top highlight and the inner bevel line, then the style's own.
 */
function userMessage({ scheme, palette, chamfer, bubble, accent }) {
  const c = chamfer
  const inset = 3 // the inner bevel line sits 2.5 in, so the slice needs c + 3
  const slice = c + inset
  const w = 2 * slice + 24
  const h = 2 * slice + 16
  const tones = TONES[scheme]
  const hue = accentOf(palette, scheme, accent)
  const paths = []

  // 1. Body: opaque, the bubble's own color.
  paths.push({ d: path(octagon(w, h, c, 0)), color: 'bg-user-message' })

  // 2. Sheen: Prism's `linear-gradient(#FFFFFF06, #0000 55%)` as four stacked bands, each a
  // little shorter, so the light builds toward the top. Light mode has none in Prism; aura
  // tints it with the accent instead.
  const sheenAt = [0.55, 0.42, 0.28, 0.14].map(f => r(h * f))
  if (bubble === 'aura') {
    const a = scheme === 'light' ? '0c' : '0a'
    for (const b of sheenAt) paths.push({ d: topBand(w, c, 0, b), color: alpha(hue, a) })
  } else if (scheme !== 'light') {
    for (const b of sheenAt) paths.push({ d: topBand(w, c, 0, b), color: '#ffffff02' })
  }

  // 3. Bevel faces: the two upper chamfers catch the light, the two lower ones fall in shade.
  paths.push({ d: chamferFace(w, h, c, 1, 2.5, 0), color: tones.highlight })
  paths.push({ d: chamferFace(w, h, c, 1, 2.5, 1), color: tones.highlight })
  paths.push({ d: chamferFace(w, h, c, 1, 2.5, 2), color: tones.shade })
  paths.push({ d: chamferFace(w, h, c, 1, 2.5, 3), color: tones.shade })

  // 4. Outer edge, 1 pt: the design system's border; prism takes an accent edge instead.
  const edge = bubble === 'prism' ? alpha(hue, scheme === 'light' ? '73' : '66') : 'border'
  paths.push({ d: path(octagon(w, h, c, 0.5)), strokeWidth: 1, color: edge })

  // 5. Top highlight facet: Prism's inset 1 px top light, run along the upper chamfers too.
  const top = octagon(w, h, c, 1.5)
  paths.push({ d: path([top[6], top[7], top[0], top[1], top[2], top[3]], false), strokeWidth: 1, color: tones.highlight })

  // 6. Inner bevel line, 1 pt, 2.5 in: the accent-tinted token (the accent at 12%).
  paths.push({ d: path(octagon(w, h, c, 2.5)), strokeWidth: 1, color: 'bg-accent' })

  // 7. prism: the spectrum as a hairline along the top edge, faded at both ends.
  if (bubble === 'prism') {
    const y = 1.5
    const x0 = slice
    const span = (w - 2 * slice) / SPECTRUM.length
    const strength = scheme === 'light' ? '8c' : '80'
    SPECTRUM.forEach((hex, i) => {
      const a = i === 0 || i === SPECTRUM.length - 1 ? (scheme === 'light' ? '59' : '4d') : strength
      paths.push({ d: `M${r(x0 + i * span)} ${y}H${r(x0 + (i + 1) * span)}`, strokeWidth: 1, color: alpha(hex, a) })
    })
  }

  const shadow = bubble === 'aura'
    ? { x: 0, y: 4, blur: 24, color: alpha(hue, scheme === 'light' ? '33' : '40') }
    : { x: 0, y: 6, blur: 20, color: SHADOWS[palette][scheme] }

  return {
    backgroundColor: 'bg-user-message',
    fill: { vector: { viewBox: [w, h], slice, paths } },
    paddingX: 15,
    paddingY: 10,
    shadow,
  }
}

/** A tool call's row: a graphite keycap, chamfered at the tool-row scale. */
function toolUse({ scheme, chamfer }) {
  const c = chamfer
  const slice = c + 2
  const w = 2 * slice + 16
  const h = 2 * slice + 8
  const tones = TONES[scheme]
  const body = octagon(w, h, c, 0)
  const edge = octagon(w, h, c, 0.5)
  const lit = octagon(w, h, c, 1.5)

  return {
    color: 'text-secondary',
    backgroundColor: 'surface-1',
    fill: {
      vector: {
        viewBox: [w, h],
        slice,
        paths: [
          { d: path(body), color: 'surface-1' },
          { d: path(edge), strokeWidth: 1, color: 'border' },
          // Specular top: Prism's `inset 0 1px 0` on a key.
          { d: path([lit[7], lit[0], lit[1], lit[2]], false), strokeWidth: 1, color: tones.keyTop },
          // Depth: the key's lower lip.
          { d: path([lit[3], lit[4], lit[5], lit[6]], false), strokeWidth: 1, color: tones.keyBottom },
        ],
      },
    },
    paddingX: 8,
    paddingY: 3,
    shadow: { x: 0, y: 1, blur: 4, color: tones.keyShadow },
  }
}

/**
 * The whole `style` for `$.theme.set`: Prism's type rhythm, the faceted bubble and the
 * keycap tool row. Claude's reply keeps no box, as the app draws it.
 *
 * @param {{ scheme: 'dark'|'light'|'auto', palette: 'obsidian'|'warm', corner?: 'sharp'|'balanced'|'soft',
 *   bubble?: 'classic'|'prism'|'aura', accent?: 'follow'|'cobalt'|'iris'|'amber'|'mono' }} options
 */
export function facetStyle({ scheme, palette, corner = 'balanced', bubble = DEFAULT_BUBBLE, accent = 'follow' }) {
  const chamfers = CHAMFERS[corner] ?? CHAMFERS.balanced
  const kind = BUBBLE_STYLES.includes(bubble) ? bubble : DEFAULT_BUBBLE

  return {
    Text: { lineHeight: 24 },
    Heading: { fontWeight: 'semibold', letterSpacing: -0.2 },
    UserMessage: userMessage({ scheme, palette, chamfer: chamfers.bubble, bubble: kind, accent }),
    AssistantMessage: { lineHeight: 25, letterSpacing: 0.1 },
    ToolUse: toolUse({ scheme, chamfer: chamfers.toolRow }),
  }
}
