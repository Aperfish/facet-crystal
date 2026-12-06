// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-06: original runtime props for Facet's shared companion renderer.
// Modified 2026-12-06: held props a pixel lower, with the bodies on their shorter legs.
const COLORS = {
  r: '#b94b73', p: '#eb84ac', y: '#f4ce6f', w: '#fff1dc', n: '#794229',
  k: '#3f344d', c: '#d7e7f1', s: '#9f8677', B: '#6983ac',
}

function pixels(x, y, rows) {
  return rows.flatMap((row, dy) => [...row].flatMap((color, dx) =>
    color === '.' ? [] : [[x + dx, y + dy, COLORS[color]]]))
}

const CUP = pixels(9, 6, ['.cccc..', 'knnnck.', 'knnnc.k', '.kcccck', '..kkk..'])
export const PET_PROPS = {
  donut0: pixels(10, 5, ['.rrr..', 'rpyppr', 'pp..pr', 'nppprn', '.nnnn.']),
  donut1: pixels(10, 5, ['.rr...', 'rpy...', 'pp...r', 'npprrn', '.nnnn.']),
  coffee0: [...CUP, ...pixels(10, 2, ['.B.B', 'B.B.', '.B.B'])],
  coffee1: [...CUP, ...pixels(10, 2, ['B.B.', '.B.B', 'B.B.'])],
  book: pixels(4, 6, ['.wwkww.', 'wwckwcw', 'swwkwcs', '.kkkkk.']),
}

// The neutral question mark for Claude's fixed thinking pose.
export const CLAWD_QUESTION = {
  x: 5,
  y: -9,
  rows: ['.kkk.', 'k...k', '...k.', '..k..', '.....', '..k..'],
  colors: { dark: '#a7a39c', light: '#57524b' },
}
