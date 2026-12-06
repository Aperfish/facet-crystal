// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: cover the startup theme order, cache reuse, and an unavailable cache.
// Modified 2026-12-06: these tests read /facet's replies in English, whatever the machine's locale.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import type { ThemeSetArgs } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { sceneSvg } from './scene.js'
import { EMPTY_TELEMETRY } from './hud.js'
import { makeColors } from './make-colors.js'
import { MODES } from './palettes.js'

// /facet's replies in English here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'en-US'
// The mod itself runs apart from this file: its language comes from its settings page.
const EN = { options: { lang: 'en' } } as const

function catchSets(on: Parameters<Parameters<typeof test>[1]>[1]): ThemeSetArgs[] {
  const sets: ThemeSetArgs[] = []
  const store = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)

    return { value: undefined }
  })
  on('store.delete', (_, e) => (store.delete(e.key), { value: undefined }))
  on('theme.set', (_, e) => {
    sets.push(e)

    return { value: { isDrawn: true } }
  })

  return sets
}

test('/facet warm-charcoal pins dark Warm Charcoal with the warm scene', EN, async ($, on) => {
  const sets = catchSets(on)
  const result = await $.command.run({ command: 'facet', args: 'warm-charcoal' })
  const last = sets.at(-1)

  expect(result.text).toContain('Warm Charcoal')
  expect(last?.overrideColorScheme).toBe('dark')
  expect(last?.colors?.inputs.dark?.['bg-user-message']).toBe('#201f1d')
  expect(last?.colors?.inputs.light).toBeUndefined()
  expect(last?.backdrop).toEqual({ scene: 'facet-warm-dark', glass: { blur: 28, opacity: 0.4, tint: '#181715' } })
})

test('/facet obsidian follows the mode and /facet motion off drops the backdrop', EN, async ($, on) => {
  const sets = catchSets(on)
  await $.command.run({ command: 'facet', args: 'obsidian' })
  expect(sets.at(-1)?.overrideColorScheme).toBeUndefined()
  expect(Object.keys(sets.at(-1)?.colors?.inputs ?? {}).sort()).toEqual(['dark', 'light'])

  await $.command.run({ command: 'facet', args: 'motion off' })
  expect(sets.at(-1)?.backdrop).toBeUndefined()
})

test('/facet glass sets panel opacity and refuses out-of-range values', EN, async ($, on) => {
  const sets = catchSets(on)
  const result = await $.command.run({ command: 'facet', args: 'glass 25' })

  expect(result.text).toContain('glass 25%')
  expect(sets.at(-1)?.backdrop).toEqual({ scene: 'facet-obsidian', glass: { blur: 28, opacity: 0.25 } })

  const refused = await $.command.run({ command: 'facet', args: 'glass 100' })
  expect(refused.text).toContain('Usage')
  expect(sets.length).toBe(1)
})

test('an unknown look is refused and sets nothing', EN, async ($, on) => {
  const sets = catchSets(on)
  const result = await $.command.run({ command: 'facet', args: 'neon' })

  expect(result.text).toContain('Unknown look')
  expect(sets).toEqual([])
})

test('both scenes are pure vector and well under the size limit', EN, () => {
  for (const name of ['obsidian', 'warm']) {
    const svg = sceneSvg(name) ?? ''

    expect(svg.length).toBeLessThan(10_000)
    expect(svg).not.toContain('<image')
    expect(svg).not.toContain('href')
  }
  expect(sceneSvg('neon')).toBeUndefined()
})

test('telemetry starts with no cache writes', EN, () => {
  expect(EMPTY_TELEMETRY.cacheWrite).toBe(0)
})

/** WCAG contrast of two #rrggbb colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('surfaces step apart: four in dark, three in light (surface-2 and -3 are one gray there)', EN, () => {
  for (const [name, mode] of Object.entries(MODES)) {
    const a = mode.gray.anchors
    const isDark = a['surface-3'] !== undefined
    const steps = isDark ? [a['surface-0'], a['surface-1'], a['surface-2'], a['surface-3']] : [a['surface-0'], a['surface-1'], a['surface-2']]

    expect(new Set(steps.map(s => s?.toLowerCase())).size).toBe(steps.length)
    for (const surface of steps) {
      expect(contrast(a['text-primary'], surface as string)).toBeGreaterThanOrEqual(7)
    }
    expect(contrast(a['text-muted'] as string, a['surface-0'])).toBeGreaterThanOrEqual(4.5)
    expect(contrast(a['text-muted'] as string, a['surface-2'] as string)).toBeGreaterThanOrEqual(4.5)
    const { problems } = makeColors({ label: name, only: isDark ? 'dark' : 'light', [isDark ? 'dark' : 'light']: { gray: mode.gray, roles: mode.roles } })
    expect(problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
  }
})

test('/facet fold and /facet toolrows switch and store their parts; older stored parts default both on', EN, async ($, on) => {
  const store = new Map<string, unknown>([['parts', { hud: true, pets: false, spinner: true, pet: 'prism' }]])
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => (store.set(e.key, e.value), { value: undefined }))
  on('theme.set', () => ({ value: { isDrawn: true } }))

  await $.command.run({ command: 'facet', args: 'obsidian' })
  expect((await $.command.run({ command: 'facet', args: 'pets on' })).text).toBe('Facet: pets on')
  // An older build's stored parts lack fold and toolrows: they come back on.
  expect(store.get('parts')).toMatchObject({ pets: true, fold: true, toolrows: true })

  expect((await $.command.run({ command: 'facet', args: 'fold off' })).text).toBe('Facet: fold off')
  expect((await $.command.run({ command: 'facet', args: 'toolrows off' })).text).toBe('Facet: toolrows off')
  expect(store.get('parts')).toMatchObject({ hud: true, pets: true, fold: false, toolrows: false })

  await $.command.run({ command: 'facet', args: 'fold on' })
  expect(store.get('parts')).toMatchObject({ fold: true, toolrows: false })
  expect((await $.command.run({ command: 'facet', args: 'toolrows maybe' })).text).toBe('Usage: /facet toolrows on|off')
})

// Modified 2026-12-05: the cached look comes first at session.start, and is not set twice.
test('session.start applies the theme before registering the command and reads its cache once', EN, async ($, on) => {
  const calls: string[] = []
  const store = new Map<string, unknown>()
  let cacheReads = 0
  on('store.get', (_, e) => {
    if (e.key === 'lookCache') cacheReads++
    if (e.key === 'look' || e.key === 'parts') calls.push(e.key)
    return { value: store.get(e.key) }
  })
  on('store.set', (_, e) => (store.set(e.key, e.value), { value: undefined }))
  on('theme.set', (_, e) => (calls.push(`theme:${e.backdrop?.scene ?? 'none'}`), { value: { isDrawn: true } }))
  on('command.register', () => (calls.push('command'), { value: undefined }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000 }, rateLimits: [] } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  const start = { cwd: 'C:/work', surface: 'desktop', isInteractive: true }

  // A first session: nothing cached, so the theme comes once settings are read, then is kept.
  store.set('look', 'warm-charcoal')
  await $.session.start(start)
  expect(calls).toEqual(['look', 'theme:facet-warm-dark', 'parts', 'command'])
  expect(cacheReads).toBe(1)
  const kept = store.get('lookCache')
  expect(kept?.scene).toBe('warm')
  expect(kept?.look?.backdrop?.scene).toBe('facet-warm-dark')

  // Same settings next session: the kept look is the first call, and only once.
  calls.length = 0
  await $.session.start(start)
  expect(calls).toEqual(['theme:facet-warm-dark', 'look', 'parts', 'command'])
  expect(cacheReads).toBe(2)

  // The settings changed in between: the kept look first, then the new one.
  store.set('look', 'obsidian')
  calls.length = 0
  await $.session.start(start)
  expect(calls).toEqual(['theme:facet-warm-dark', 'look', 'theme:facet-obsidian', 'parts', 'command'])
  expect(cacheReads).toBe(3)
})

test('session.start builds the selected theme when reading the look cache fails', EN, async ($, on) => {
  const sets: ThemeSetArgs[] = []
  on('store.get', (_, e) => {
    if (e.key === 'lookCache') throw new Error('cache unavailable')
    return { value: e.key === 'look' ? 'warm-charcoal' : undefined }
  })
  on('store.set', () => ({ value: undefined }))
  on('theme.set', (_, e) => (sets.push(e), { value: { isDrawn: false, reason: 'no attached client' } }))
  on('command.register', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000 }, rateLimits: [] } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: 'C:/work', surface: 'desktop', isInteractive: true })

  expect(sets).toHaveLength(1)
  expect(sets[0]?.backdrop?.scene).toBe('facet-warm-dark')
})

// Modified 2026-12-05: every wait on the person, a permission prompt included, tilts Clawd once.
test('a permission prompt tilts Clawd once; a question is left to its own hook', EN, async ($, on) => {
  const tilts: number[] = []
  let n = 0
  on('clock.now', () => ({ value: 1_000 }))
  on('ui.invalidate', () => ({ value: undefined }))
  on('state.set', (_, e, next) => {
    if (e.key === 'lead' && JSON.stringify(e.value).includes('"tilt"')) tilts.push(++n)

    return next(e)
  })
  on('session.state', (_, e) => ({ status: e.status }))

  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  expect(tilts.length).toBe(1)
  // Still waiting, a burst folding to the same state: no second tilt.
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  expect(tilts.length).toBe(1)
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' })
  expect(tilts.length).toBe(1)
})

// Modified 2026-12-05: round three's look commands.
test('/facet accent, corner and sound tool reach the theme, and each look names its code themes', EN, async ($, on) => {
  const sets = catchSets(on)

  await $.command.run({ command: 'facet', args: 'daylight-crystal' })
  expect(sets.at(-1)?.colors?.codeTheme).toEqual({ light: 'github-light' })
  expect(sets.at(-1)?.backdrop?.scene).toBe('facet-obsidian-light')

  await $.command.run({ command: 'facet', args: 'obsidian' })
  expect(sets.at(-1)?.colors?.codeTheme).toEqual({ dark: 'github-dark-dimmed', light: 'github-light' })
  expect(sets.at(-1)?.backdrop?.scene).toBe('facet-obsidian')
  const own = sets.at(-1)?.colors?.inputs.dark?.['role-accent-fill']

  const accent = await $.command.run({ command: 'facet', args: 'accent amber' })
  expect(accent.text).toContain('accent amber')
  // makeColors builds the whole accent ramp from the tone, so its fill moves.
  expect(sets.at(-1)?.colors?.inputs.dark?.['role-accent-fill']).not.toBe(own)
  await $.command.run({ command: 'facet', args: 'accent follow' })
  expect(sets.at(-1)?.colors?.inputs.dark?.['role-accent-fill']).toBe(own)

  const before = JSON.stringify(sets.at(-1)?.style)
  await $.command.run({ command: 'facet', args: 'corner soft' })
  // The faceted bubble cuts its corners deeper: its drawing changes with the preset.
  expect(JSON.stringify(sets.at(-1)?.style)).not.toBe(before)
  const soft = JSON.stringify(sets.at(-1)?.style)
  await $.command.run({ command: 'facet', args: 'bubble prism' })
  expect(JSON.stringify(sets.at(-1)?.style)).not.toBe(soft)
  expect((await $.command.run({ command: 'facet', args: 'bubble glossy' })).text).toContain('Usage: /facet bubble')

  await $.command.run({ command: 'facet', args: 'sound on' })
  expect(sets.at(-1)?.sound?.cues?.tool).toBeUndefined()
  await $.command.run({ command: 'facet', args: 'sound tool on' })
  expect(sets.at(-1)?.sound?.cues?.tool).toBeDefined()

  expect((await $.command.run({ command: 'facet', args: 'accent neon' })).text).toContain('Usage: /facet accent')
  expect((await $.command.run({ command: 'facet', args: 'corner round' })).text).toContain('Usage: /facet corner')
})

// Modified 2026-12-05: round four's /facet ripple and /facet wallpaper.
const WALL = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" data-grain="12"><g><path fill="#2a3140" d="M0 0L1600 0L1600 900L0 900Z"/><path fill="#c08050" d="M200 200L900 300L400 800Z"/></g></svg>'

test('/facet ripple and /facet wallpaper reach the theme; a picture that is not SVG is turned away', EN, async ($, on) => {
  const sets = catchSets(on)
  const files = new Map([['C:/pics/wall.svg', WALL], ['C:/pics/photo.png', 'PNG']])
  // The engine may hand the path on resolved: match it by its file name.
  on('fs.read', (_, e) => ({ value: [...files].find(([path]) => e.path.split('\\').join('/').endsWith(path.split('/').pop()))?.[1] ?? '' }))

  expect((await $.command.run({ command: 'facet', args: 'ripple on' })).text).toContain('ripple on')
  expect((await $.command.run({ command: 'facet', args: 'ripple sometimes' })).text).toContain('Usage: /facet ripple')

  expect((await $.command.run({ command: 'facet', args: 'wallpaper "C:/pics/photo.png"' })).text).toContain('vectorize_wallpaper.py')
  const on1 = await $.command.run({ command: 'facet', args: 'wallpaper "C:/pics/wall.svg"' })
  expect(on1.text).toContain('wallpaper on')
  expect(sets.at(-1)?.backdrop?.scene).toMatch(/^facet-wall/)

  expect((await $.command.run({ command: 'facet', args: 'wallpaper dim 30' })).text).toContain('wallpaper dim 30')
  expect((await $.command.run({ command: 'facet', args: 'wallpaper blur 99' })).text).toContain('Usage: /facet wallpaper blur')

  await $.command.run({ command: 'facet', args: 'wallpaper off' })
  expect(sets.at(-1)?.backdrop?.scene).not.toMatch(/^facet-wall/)
})
