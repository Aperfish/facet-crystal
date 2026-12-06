// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Modified 2026-12-05: new file, tests for Facet beside a backdrop mod (theme-examples).
// Modified 2026-12-06: these tests read /facet's replies in English, whatever the machine's locale.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import { BACKDROP_PLUGINS, dressBackdrop, replayArgs, sceneOf } from './coexist.js'

// /facet's replies in English here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'en-US'
// The mod itself runs apart from this file: its language comes from its settings page.
const EN = { options: { lang: 'en' } } as const

const OURS = {
  colors: { v: 1, inputs: { dark: { 'surface-0': '#141413' } } },
  style: { UserMessage: { radius: 16 } },
  sound: { cues: { done: { layers: [] } } },
  overrideColorScheme: 'dark',
  backdrop: { scene: 'facet-warm-dark', glass: { blur: 28, opacity: 0.4 } },
}

test('their backdrop, glass and mode stand; Facet adds colors, style and its sound', EN, () => {
  const theirs = { backdrop: { scene: 'koi-pond', id: 'koi-pond', glass: { blur: 12, opacity: 0.5 } }, overrideColorScheme: 'light' }
  const dressed = dressBackdrop(theirs, OURS)

  expect(dressed.backdrop).toEqual(theirs.backdrop)
  expect(dressed.overrideColorScheme).toBe('light')
  expect(dressed.colors).toEqual(OURS.colors)
  expect(dressed.style).toEqual(OURS.style)
  expect(dressed.sound).toEqual(OURS.sound)
})

test('a scene with its own sound keeps it, and a set naming no mode takes Facet’s pinned one', EN, () => {
  const own = { ambience: { layers: [] } }
  const dressed = dressBackdrop({ backdrop: { scene: 'falling-sand' }, sound: own }, OURS)

  expect(dressed.sound).toBe(own)
  expect(dressed.overrideColorScheme).toBe('dark')
})

test('only real choices are shown again, for this session alone', EN, () => {
  expect(replayArgs('koi-pond-night')).toBe('koi-pond-night session')
  expect(replayArgs('fireworks-night')).toBeUndefined()
  expect(replayArgs('koi-pond--fireworks-a')).toBeUndefined()
  expect(replayArgs('Koi Pond')).toBeUndefined()
  expect(replayArgs(undefined)).toBeUndefined()
  expect(sceneOf({ id: 'night-reef' })).toBe('night-reef')
  expect(sceneOf({ scene: 'night-reef', id: 'x' })).toBe('night-reef')
  expect(BACKDROP_PLUGINS).toContain('theme-examples')
})

function world(on, external) {
  const sets = []
  const runs = []
  // Facet's session state, kept here: a value and its version per key.
  const state = new Map([['externalBackdrop', external]])
  const versions = new Map()
  const gets = []
  globalThis.__gets = gets
  on('state.get', (_, e, next) => (gets.push(e.key),
    state.has(e.key) ? { value: { value: state.get(e.key), version: versions.get(e.key) ?? 1 } } : next(e)))
  on('state.set', (_, e, next) => {
    if (!state.has(e.key)) return next(e)
    const version = (versions.get(e.key) ?? 1) + 1
    state.set(e.key, e.value)
    versions.set(e.key, version)

    return { value: { isSet: true, version } }
  })
  on('store.get', (_, e) => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('theme.set', (_, e) => (sets.push(e), { value: { isDrawn: true } }))
  // Beneath the plugins: a /custom-theme that sets nothing, as when theme-examples is gone.
  on('command.run', (_, e, next) => (e.command === 'custom-theme' ? (runs.push(e.args), { text: 'Unknown command' }) : next(e)))
  on('command.register', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000 }, rateLimits: [] } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  return { sets, runs, state }
}

test('at a start beside a backdrop mod, Facet sets no theme over it', EN, async ($, on) => {
  const { sets } = world(on, { plugin: 'theme-examples', scene: 'night-reef' })

  await $.session.start({ cwd: 'C:/work', surface: 'desktop', isInteractive: true })
  expect(sets.length).toBe(0)
})

test('a Facet change asks the backdrop mod to show its scene again; a refused run brings Facet’s own back', EN, async ($, on) => {
  const { sets, state } = world(on, { plugin: 'theme-examples', scene: 'night-reef' })
  on('command.list', () => ({ value: [{ name: 'custom-theme', description: 'Pick a theme.' }] }))

  const said = await $.command.run({ command: 'facet', args: 'warm-charcoal' })
  // Facet chose to have the other mod re-show its scene, and set nothing over it itself.
  expect(said.text).toContain('over theme-examples: night-reef')
  // Here no mod registered /custom-theme, so the queued run is refused, as it would be for a
  // mod turned off meanwhile: Facet's own look stands again rather than a bare window.
  await new Promise(resolve => setTimeout(resolve, 50))
  expect(sets.every(set => String(set.backdrop?.scene).startsWith('facet-'))).toBe(true)
  if (sets.length > 0) expect(state.get('externalBackdrop')).toBeNull()
})

test('with the backdrop mod gone, a Facet change brings Facet’s own backdrop back', EN, async ($, on) => {
  const { sets, runs, state } = world(on, { plugin: 'theme-examples', scene: 'night-reef' })
  on('command.list', () => ({ value: [] }))

  const said = await $.command.run({ command: 'facet', args: 'warm-charcoal' })
  expect(runs).toEqual([])
  expect(sets.at(-1)?.backdrop?.scene).toMatch(/^facet-/)
  expect(state.get('externalBackdrop')).toBeNull()
  expect(said.text).not.toContain('over theme-examples')
})
