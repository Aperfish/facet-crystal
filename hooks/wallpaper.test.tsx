// SPDX-License-Identifier: GPL-3.0-only
// @ts-nocheck: the tests poke at bad inputs the types refuse.
// Modified 2026-12-05: new file; the wallpaper scene's settings, composer, checker and scene names.
// The Python side (tools/vectorize_wallpaper.py) checks itself: python -I tools/vectorize_wallpaper.py --self-test
import { expect, test } from 'claude-code/testing'

import { FOLLOW_SCENES, PINNED_SCENES, SCENE_NAMES, sceneSvg, isWallScene, WALL_SCENES, wallSceneFor } from './scene.js'
import {
  composeWallpaper,
  DEFAULT_SCRIM,
  parseWallpaper,
  settingFromCommand,
  WALL_LIMIT,
  WALL_RANGES,
  wallpaperProblems,
  wallSettings,
} from './wallpaper.js'

/** A picture shaped like the tool's output: flat triangles, one path per #rgb color. */
function fakeWall(targetChars = 2_000, grain = 25) {
  const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" data-facet-wall="1" data-grain="${grain}">
<rect width="1600" height="900" fill="#435"/>
<g shape-rendering="crispEdges">`
  const tail = '\n</g>\n</svg>'
  const paths = []
  let size = head.length + tail.length
  let i = 0
  while (size < targetChars - 120) {
    const color = '#' + ((i * 2654435761) >>> 0).toString(16).padStart(8, '0').slice(0, 3)
    const segs = []
    for (let k = 0; k < 3; k++) {
      const x = (i * 37 + k * 11) % 1590
      const y = (i * 53 + k * 7) % 890
      segs.push(`M${x} ${y}L${x + 10} ${y}L${x} ${y + 10}Z`)
    }
    const path = `\n<path fill="${color}" d="${segs.join('')}"/>`
    paths.push(path)
    size += path.length
    i++
  }

  return head + paths.join('') + tail
}

test('settings clamp to Prism ranges, and an unset scrim stays null', () => {
  expect(wallSettings()).toEqual({ opacity: 0.28, blur: 4, dim: 0.45, scrim: null })
  expect(wallSettings({ opacity: 2, blur: -5, dim: 1, scrim: 3 })).toEqual({ opacity: 0.85, blur: 0, dim: 0.85, scrim: 1 })
  expect(wallSettings({ opacity: 0, blur: 99, dim: -1, scrim: -1 })).toEqual({ opacity: 0.05, blur: 24, dim: 0, scrim: 0 })
  expect(wallSettings({ opacity: 'x', blur: NaN, dim: null })).toEqual({ opacity: 0.28, blur: 4, dim: 0.45, scrim: null })
  expect(WALL_RANGES.blur).toEqual({ min: 0, max: 24, initial: 4 })
  expect(DEFAULT_SCRIM).toEqual({ dark: 0.52, light: 0.66 })
})

test('slash command values: percent for opacity, dim and scrim, px for blur', () => {
  expect(settingFromCommand('dim', '45')).toBe(0.45)
  expect(settingFromCommand('scrim', '100')).toBe(1)
  expect(settingFromCommand('opacity', '28')).toBe(0.28)
  expect(settingFromCommand('blur', '12')).toBe(12)
  expect(settingFromCommand('opacity', '2')).toBeUndefined()
  expect(settingFromCommand('dim', '90')).toBeUndefined()
  expect(settingFromCommand('blur', '25')).toBeUndefined()
  expect(settingFromCommand('blur', '')).toBeUndefined()
  expect(settingFromCommand('glow', '5')).toBeUndefined()
  expect(settingFromCommand('constructor', '5')).toBeUndefined()
})

test('the picture parses to its viewBox, grain and inner markup', () => {
  const wall = parseWallpaper(fakeWall())

  expect(wall?.width).toBe(1600)
  expect(wall?.height).toBe(900)
  expect(wall?.grain).toBe(25)
  expect(wall?.body.startsWith('<rect')).toBe(true)
  expect(parseWallpaper('<div></div>')).toBeUndefined()
  expect(parseWallpaper('<svg><rect/></svg>')).toBeUndefined()
  expect(parseWallpaper(fakeWall(125_000))).toBeUndefined()
  expect(parseWallpaper(42)).toBeUndefined()
})

test('a dark wallpaper: page, blurred picture at its opacity, dark veil, middle-heavy scrim', () => {
  const svg = composeWallpaper(fakeWall(), { opacity: 0.4, blur: 8, dim: 0.3, scrim: 0.6 }, { scheme: 'dark', pageDark: '#121110' }) ?? ''

  expect(wallpaperProblems(svg)).toEqual([])
  expect(svg).toContain('preserveAspectRatio="xMidYMid slice"')
  expect(svg).toContain('data-scene="wall-dark"')
  expect(svg).toContain('.page { fill: #121110; }')
  expect(svg).toContain('<g opacity="0.4" filter="url(#facet-wall-blur)">')
  // sqrt(8² + (25 / 4)²)
  expect(svg).toContain('stdDeviation="10.152"')
  expect(svg).toContain('.veil { fill: #080a0e; opacity: 0.3; }')
  expect(svg).toContain('.scrim { opacity: 0.6; }')
  expect(svg).not.toContain('prefers-color-scheme')
  // The scrim is fullest over the conversation and lighter at both edges.
  const stops = [...svg.matchAll(/class="ink" offset="([\d.]+)" stop-opacity="([\d.]+)"/g)].map(m => [Number(m[1]), Number(m[2])])
  const at = x => stops.find(([o]) => o === x)?.[1]

  expect(at(0.42)).toBe(1)
  expect(at(0.74)).toBe(1)
  expect(at(0)).toBeLessThan(0.5)
  expect(at(1)).toBeLessThan(0.5)
  // The layers stack page, picture, veil, scrim.
  const order = ['class="page"', 'filter="url(#facet-wall-blur)"', 'class="veil"', 'class="scrim"'].map(s => svg.indexOf(s))

  expect(order).toEqual([...order].sort((a, b) => a - b))
})

test('a light wallpaper lays pale veils, and an unset scrim takes the scheme default', () => {
  const light = composeWallpaper(fakeWall(), {}, { scheme: 'light' }) ?? ''

  expect(light).toContain('.veil { fill: #f6f8fc; opacity: 0.45; }')
  expect(light).toContain('.page { fill: #f4f7fb; }')
  expect(light).toContain(`.scrim { opacity: ${DEFAULT_SCRIM.light}; }`)
  expect(light).not.toContain('#080a0e')
  const dark = composeWallpaper(fakeWall(), {}, { scheme: 'dark' }) ?? ''

  expect(dark).toContain(`.scrim { opacity: ${DEFAULT_SCRIM.dark}; }`)
  const auto = composeWallpaper(fakeWall(), { blur: 0 }) ?? ''

  expect(auto).toContain('data-scene="wall"')
  expect(auto).toContain('@media (prefers-color-scheme: light)')
  expect(auto).toContain('#080a0e')
  expect(auto).toContain('#f6f8fc')
  // Blur 0 still melts the facets a little.
  expect(auto).toContain('stdDeviation="6.25"')
})

test('a picture at the tool budget composes under the Svg limit', () => {
  const big = fakeWall(110_000)

  expect(big.length).toBeLessThan(110_001)
  const svg = composeWallpaper(big, { opacity: 0.85, blur: 24, dim: 0.85, scrim: 1 }, { scheme: 'auto' }) ?? ''

  expect(svg.length).toBeGreaterThan(110_000)
  expect(svg.length).toBeLessThan(WALL_LIMIT)
  expect(wallpaperProblems(svg)).toEqual([])
  for (const word of ['href', '<image', '<script', 'CDATA', '<!--', 'data:', 'base64']) {
    expect(svg).not.toContain(word)
  }
})

test('the checker refuses what the engine refuses', () => {
  const ok = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#000"/></svg>'

  expect(wallpaperProblems(ok)).toEqual([])
  const bad = {
    href: ok.replace('<rect', '<use href="#a"/><rect'),
    image: ok.replace('<rect', '<image width="1"/><rect'),
    data: ok.replace('#000', 'data:x'),
    comment: ok.replace('<rect', '<!-- hi --><rect'),
    cdata: ok.replace('<rect', '<style><![CDATA[ x ]]></style><rect'),
    remoteUrl: ok.replace('fill="#000"', 'fill="url(http://x/y)"'),
    reference: ok.replace('#000', '&#35;000'),
    backslash: ok.replace('#000', '\\23 000'),
    bareAttribute: ok.replace('<rect', '<rect hidden'),
    font: ok.replace('<rect', '<style>@font-face { font-family: x; }</style><rect'),
    unclosedStyle: ok.replace('<rect', '<style>.a { fill: red; }<rect'),
    handler: ok.replace('<rect', '<rect onload="x()"/><rect'),
    script: ok.replace('<rect', '<script>x</script><rect'),
    feImage: ok.replace('<rect', '<filter id="f"><feImage/></filter><rect'),
    tooLong: ok.replace('<rect', `<g id="${'x'.repeat(WALL_LIMIT)}"/><rect`),
    notSvg: '<div></div>',
  }
  for (const [what, svg] of Object.entries(bad)) {
    expect([what, wallpaperProblems(svg).length > 0]).toEqual([what, true])
  }
  expect(wallpaperProblems(42)).toEqual(['not text'])
  // A local fragment is fine.
  expect(wallpaperProblems(ok.replace('fill="#000"', 'fill="url(#g)"'))).toEqual([])
})

test('a picture that would break the rules composes to nothing', () => {
  expect(composeWallpaper(fakeWall().replace('<rect', '<image width="1"/><rect'), {})).toBeUndefined()
  expect(composeWallpaper(fakeWall().replace('<rect', '<a href="#x"/><rect'), {})).toBeUndefined()
  expect(composeWallpaper('not an svg', {})).toBeUndefined()
  expect(composeWallpaper(fakeWall().replace('</g>', '</g><svg viewBox="0 0 1 1"></svg>'), {})).toBeUndefined()
})

test('wallpaper scene names: facet-wall follows the mode, facet-wall-<scheme> pins one', () => {
  expect(WALL_SCENES).toEqual(['wall', 'wall-dark', 'wall-light'])
  expect(wallSceneFor('dark')).toBe('facet-wall-dark')
  expect(wallSceneFor('light')).toBe('facet-wall-light')
  expect(wallSceneFor('auto')).toBe('facet-wall')
  expect(isWallScene('facet-wall-dark')).toBe(true)
  expect(isWallScene('wall')).toBe(true)
  expect(isWallScene('facet-warm-dark')).toBe(false)
  // The palette scenes are untouched.
  expect(SCENE_NAMES).toEqual([...FOLLOW_SCENES, ...PINNED_SCENES])
  for (const name of SCENE_NAMES) {
    expect(sceneSvg(name)).toBe(sceneSvg(name, { svg: fakeWall() }))
  }
})

test('sceneSvg draws the wallpaper given the picture, and the palette scene without one', () => {
  const svg = sceneSvg('wall-dark', { svg: fakeWall(), settings: { dim: 0.2 }, palette: 'warm' }) ?? ''

  expect(svg).toContain('data-scene="wall-dark"')
  expect(svg).toContain('.page { fill: #121110; }')
  expect(svg).toContain('.veil { fill: #080a0e; opacity: 0.2; }')
  expect(sceneSvg('wall-light', { svg: fakeWall() })).toContain('.page { fill: #e8eef6; }')
  expect(sceneSvg('wall')).toBe(sceneSvg('obsidian'))
  expect(sceneSvg('wall-dark', { palette: 'warm' })).toBe(sceneSvg('warm-dark'))
  expect(sceneSvg('wall-light', { svg: '<svg>bad</svg>', palette: 'warm' })).toBe(sceneSvg('warm-light'))
  for (const bad of ['wall-dusk', 'wall-', 'walls', 'facet-wall']) {
    expect(sceneSvg(bad, { svg: fakeWall() })).toBeUndefined()
  }
})
