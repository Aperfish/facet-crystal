// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Obsidian Prism and its dual mascot rig concept)
// Modified 2026-12-04: original pixel companions inspired by Obsidian Prism's dual
// mascot rig (dual-mascot-rig.js); new artwork, no copied pixels.

/** One sprite pixel, in CSS px. */
const PX = 3

/** The whole drawing, in CSS px: two 16x10 sprites side by side, feet on the bottom edge. */
export const COMPANION_SIZE = { width: 112, height: 44 }

// Shard: a small faceted crystal with spectrum facets on top and a glowing face.
// o outline, a b c d facets, k core, e eye, w eye shine, p blush
const SHARD = [
  '.....oooooo.....',
  '....oaabbcco....',
  '...oaaabbccdo...',
  '..oaakkkkkkddo..',
  '..okkwekkwekko..',
  '..okkeekkeekko..',
  '...okpkkkkpko...',
  '....okkkkkko....',
  '.....oo..oo.....',
  '.....oo..oo.....',
]

// Mochi: a small round pixel cat.
// o outline, i inner ear, m fur, e eye, w eye shine, p blush, n nose
const MOCHI = [
  '..oo........oo..',
  '.oio........oio.',
  '.ommoooooooommo.',
  '.ommmmmmmmmmmmo.',
  '.ommwemmmmwemmo.',
  '.ommeemmmmeemmo.',
  '.ompmmmnnmmmpmo.',
  '..ommmmmmmmmmo..',
  '...ommmmmmmmo...',
  '....oo....oo....',
]

const PALETTES = {
  obsidian: {
    outline: '#3a3160',
    outlineLight: '#1b1630',
    eye: '#14121f',
    shine: '#ffffff',
    spectrum: ['#4285f4', '#9b72cb', '#ea4335', '#fbbc04'],
    shard: { a: '#4285f4', b: '#9b72cb', c: '#ea4335', d: '#fbbc04', k: '#9edcfd', p: '#f7a1c4' },
    mochi: { m: '#a99cf4', i: '#f4a6d7', p: '#f19ac9', n: '#4b3480' },
  },
  warm: {
    outline: '#5a3a28',
    outlineLight: '#2b1d14',
    eye: '#1c1410',
    shine: '#ffffff',
    spectrum: ['#8c3f27', '#d97757', '#f0a37e', '#f6bd60'],
    shard: { a: '#8c3f27', b: '#d97757', c: '#f0a37e', d: '#f6bd60', k: '#fde3cf', p: '#e58b74' },
    mochi: { m: '#f3dcb2', i: '#f0a37e', p: '#e9967a', n: '#8c3f27' },
  },
}

/** Horizontal runs of one grid, as rects grouped by pixel code. */
function runs(grid) {
  const out = {}
  grid.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      if (ch === '.') {
        x++
        continue
      }
      let w = 1
      while (row[x + w] === ch) w++
      ;(out[ch] ||= []).push(`<rect x="${x * PX}" y="${y * PX}" width="${w * PX}" height="${PX}"/>`)
      x += w
    }
  })
  return out
}

/** One sprite's markup: body groups by color, then the eyes in a group that blinks. */
function sprite(grid, colors, p) {
  const byCode = runs(grid)
  const fill = { ...colors, o: p.outline, e: p.eye, w: p.shine }
  let body = ''
  for (const [code, rects] of Object.entries(byCode)) {
    if (code === 'e' || code === 'w') continue
    body += `<g class="k-${code}" fill="${fill[code]}">${rects.join('')}</g>`
  }
  const eyes =
    `<g class="eyes"><g fill="${fill.e}">${(byCode.e ?? []).join('')}</g>` +
    `<g fill="${fill.w}">${(byCode.w ?? []).join('')}</g></g>`
  return body + eyes
}

/**
 * The two companions as one SVG, drawn on top of the message box.
 * palette: 'obsidian' or 'warm'. mode: 'idle', 'working' or 'done'.
 */
export function companionsSvg({ palette = 'obsidian', mode = 'idle' } = {}) {
  const p = PALETTES[palette] ?? PALETTES.obsidian
  const m = mode === 'working' || mode === 'done' ? mode : 'idle'
  const [c0, c1, c2, c3] = p.spectrum
  const { width, height } = COMPANION_SIZE
  const top = height - 10 * PX

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" class="mode-${m}">
<style>
.bob, .wig, .eyes { transform-box: fill-box; }
.bob { transform-origin: 50% 100%; animation: bob 3.2s ease-in-out infinite; }
.mochi .bob { animation-delay: -1.6s; }
.wig { transform-origin: 50% 100%; }
.eyes { transform-origin: 50% 50%; animation: blink 5.5s linear infinite; }
.mochi .eyes { animation-duration: 6.5s; animation-delay: -2.7s; }
.shard:hover .wig, .mochi:hover .wig { animation: wiggle 0.6s ease-in-out 1; }
.mode-working .bob { animation: bobfast 0.9s ease-in-out infinite; }
.mode-working .mochi .bob { animation-delay: -0.45s; }
.mode-working .shard .k-a { animation: shimmer 3.6s linear infinite; }
.mode-working .shard .k-b { animation: shimmer 3.6s linear -0.9s infinite; }
.mode-working .shard .k-c { animation: shimmer 3.6s linear -1.8s infinite; }
.mode-working .shard .k-d { animation: shimmer 3.6s linear -2.7s infinite; }
.mode-done .bob { animation: hop 0.9s ease-out 1, bob 3.2s ease-in-out 0.9s infinite; }
.mode-done .mochi .bob { animation: hop 0.9s ease-out 0.15s 1, bob 3.2s ease-in-out 1.05s infinite; }
@media (prefers-color-scheme: light) {
  .k-o { fill: ${p.outlineLight}; }
}
@keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
@keyframes bobfast { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.15); } }
@keyframes hop { 0% { transform: translateY(0); } 35% { transform: translateY(-10px); } 60% { transform: translateY(0); } 78% { transform: translateY(-3px); } 100% { transform: translateY(0); } }
@keyframes wiggle { 0%, 100% { transform: rotate(0deg); } 25% { transform: rotate(-8deg); } 75% { transform: rotate(8deg); } }
@keyframes shimmer { 0%, 100% { fill: ${c0}; } 25% { fill: ${c1}; } 50% { fill: ${c2}; } 75% { fill: ${c3}; } }
</style>
<!-- Shard the crystal -->
<g class="shard" transform="translate(6 ${top})"><g class="bob"><g class="wig">${sprite(SHARD, p.shard, p)}</g></g></g>
<!-- Mochi the cat -->
<g class="mochi" transform="translate(58 ${top})"><g class="bob"><g class="wig">${sprite(MOCHI, p.mochi, p)}</g></g></g>
</svg>`
}
