// SPDX-License-Identifier: GPL-3.0-only
// @ts-nocheck: the test stubs answer only the fields the mod reads.
// Modified 2026-12-05: the bubble and tool row are faceted drawings (facets.js); the hooked
// Backdrop packs ripple mode and home into kind, so the event is unpacked.
// Modified 2026-12-05: the start and long-task waves fired from register.tsx.
// Modified 2026-12-05: start and longDone pulse kinds, finishKind, and the pinned scenes.
// Modified 2026-12-05: ripple modes, the home screen and the wallpaper flag packed into kind.
// Modified 2026-12-06: these tests read /facet's replies in English, whatever the machine's locale.
// Modified 2026-12-11: the crystal shows for the bare Working word only; thinking and named steps keep Claude's own spinner.
import { expect, test } from 'claude-code/testing'

import {
  crystalFor,
  finishKind,
  LONG_TURN_MS,
  packKind,
  PULSE_KINDS,
  RIPPLE_MODES,
  rippleCode,
  shaderValues,
  spinnerTempo,
  unpackKind,
} from './backdrop.js'
import { FOLLOW_SCENES, PINNED_SCENES, SCENE_NAMES, sceneFor, sceneSvg } from './scene.js'
import { CHIMES } from './sound.js'

// /facet's replies in English here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'en-US'
// The mod itself runs apart from this file: its language comes from its settings page.
const EN = { options: { lang: 'en' } } as const

const BACKDROP = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'Backdrop',
  props: { scene: 'facet-obsidian', plugin: 'facet', glass: { blur: 28, opacity: 0.4 } },
} as const

function catchSets(on) {
  const sets = []
  const store = new Map()
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)

    return { value: undefined }
  })
  on('theme.set', (_, e) => {
    sets.push(e)

    return { value: { isDrawn: true } }
  })

  return sets
}

test('on the desktop the backdrop is the shader over the SVG scene, fed the idle state', EN, async $ => {
  const ui = await $.ui.mount(BACKDROP)
  const shader = await ui.find({ type: 'Shader' })

  expect(shader?.props.module).toMatch(/backdrop-shader\.ts$/)
  const values = shader?.props.values
  expect(Object.keys(values).sort()).toEqual(['aura', 'context', 'kind', 'palette', 'pulse', 'rimTone', 'scheme', 'work'])
  expect(values).toMatchObject({ palette: 0, scheme: 0, work: 0, context: 0, rimTone: 0, aura: 0.7 })
  // The Svg under it is the finished scene that shows wherever no shader plays.
  const svg = await ui.find({ type: 'Svg' })
  expect(svg?.props.source).toContain('<svg')
  expect(svg?.props.source).toContain('facet-halo')
  await ui.unmount()
})

test('a look that pins its mode tells the shader the scheme', EN, async $ => {
  for (const [scheme, value] of [['dark', 1], ['light', 2]] as const) {
    const ui = await $.ui.mount({ ...BACKDROP, props: { ...BACKDROP.props, overrideColorScheme: scheme } })
    expect((await ui.find({ type: 'Shader' }))?.props.values.scheme).toBe(value)
    await ui.unmount()
  }
})

test('the shader works while the turn runs; a start, an error or a finished turn steps the pulse', EN, async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  const valuesNow = async () => {
    const ui = await $.ui.mount(BACKDROP)
    const values = (await ui.find({ type: 'Shader' }))?.props.values
    await ui.unmount()
    return values
  }
  const before = (await valuesNow()).pulse
  await $.turn.start({ text: 'hi', turnId: 't1' })
  let values = await valuesNow()
  expect(values.work).toBe(1)
  // The reply-start surge.
  expect(values.pulse).toBe(before + 1)
  expect(unpackKind(values.kind).kind).toBe(4)

  await $.turn.complete({ reason: 'error', answer: '', durationMs: 900, isAborted: false, turnId: 't1' })
  values = await valuesNow()
  expect(values.work).toBe(0)
  expect(values.pulse).toBe(before + 2)
  expect(unpackKind(values.kind).kind).toBe(1)

  await $.turn.start({ text: 'again', turnId: 't2' })
  await $.turn.complete({ reason: 'answer', answer: 'ok', durationMs: 900, isAborted: false, turnId: 't2' })
  values = await valuesNow()
  expect(values.pulse).toBe(before + 4)
  expect(unpackKind(values.kind).kind).toBe(2)

  // Past LONG_TURN_MS the echo wave plays instead of the plain done glow.
  await $.turn.start({ text: 'long', turnId: 't3' })
  await $.turn.complete({ reason: 'answer', answer: 'ok', durationMs: 20_000, isAborted: false, turnId: 't3' })
  expect(unpackKind((await valuesNow()).kind).kind).toBe(5)
})

test('a question steps the pulse as an ask', EN, async ($, on) => {
  on('clock.now', () => ({ value: 0 }))
  on('tool.call', () => ({ result: { output: 'answered' } }))
  const ui0 = await $.ui.mount(BACKDROP)
  const before = (await ui0.find({ type: 'Shader' }))?.props.values.pulse
  await ui0.unmount()
  await $.tool.call({ tool: 'AskUserQuestion', input: { questions: [] }, toolUseId: 'q1' }).catch(() => undefined)
  const ui = await $.ui.mount(BACKDROP)
  const values = (await ui.find({ type: 'Shader' }))?.props.values
  expect(values.pulse).toBe(before + 1)
  expect(unpackKind(values.kind).kind).toBe(3)
  await ui.unmount()
})

test('shader values stay in the ranges the shader declares', EN, () => {
  const base = { palette: 'warm', scheme: 'light', phase: 'working', tools: 2, contextPercent: 140, rimTone: 'mono', aura: 1.4, pulse: { n: 1003, kind: 2 } }
  expect(shaderValues(base)).toEqual({ palette: 1, scheme: 2, work: 2, context: 1, rimTone: 5, aura: 1, pulse: 3, kind: 2 })
  expect(shaderValues({ ...base, phase: 'compacting', tools: 0, contextPercent: null, rimTone: 'neon', scheme: 'auto' })).toMatchObject({
    work: 1,
    context: 0,
    rimTone: 0,
    scheme: 0,
  })
})

test('/facet rim and /facet aura are stored and reach the shader; bad values are refused', EN, async ($, on) => {
  const sets = catchSets(on)
  expect((await $.command.run({ command: 'facet', args: 'rim iris' })).text).toContain('rim iris')
  expect((await $.command.run({ command: 'facet', args: 'aura 35' })).text).toContain('aura 35%')
  const ui = await $.ui.mount(BACKDROP)
  expect((await ui.find({ type: 'Shader' }))?.props.values).toMatchObject({ rimTone: 3, aura: 0.35 })
  await ui.unmount()

  const count = sets.length
  for (const bad of ['rim neon', 'rim', 'aura 101', 'aura -5', 'aura half']) {
    expect((await $.command.run({ command: 'facet', args: bad })).text).toContain('Usage: /facet')
  }
  expect(sets.length).toBe(count)
})

test('the band drops its static rim line while the shader draws, and keeps it with motion off', EN, async ($, on) => {
  catchSets(on)
  const band = {
    plugin: 'facet',
    surface: 'desktop',
    component: 'AbovePrompt',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6, bodyColumns: 120 },
  }
  const rimLines = async () => {
    const ui = await $.ui.mount(band)
    const svgs = (await ui.findAll({ type: 'Svg' })).filter(svg => svg.props.alt === '' && svg.props.height === 4)
    await ui.unmount()
    return svgs.length
  }
  await $.command.run({ command: 'facet', args: 'motion on' })
  expect(await rimLines()).toBe(0)
  await $.command.run({ command: 'facet', args: 'motion off' })
  expect(await rimLines()).toBe(1)
})

test('the terminal and the editor keep their own backdrop, and another scene is left alone', EN, async $ => {
  for (const surface of ['terminal', 'vscode']) {
    const ui = await $.ui.mount({ ...BACKDROP, surface })
    expect(await ui.find({ type: 'Shader' })).toBeUndefined()
    await ui.unmount()
  }
  const other = await $.ui.mount({ ...BACKDROP, props: { ...BACKDROP.props, scene: 'lagoon', plugin: 'other' } })
  expect(await other.find({ type: 'Shader' })).toBeUndefined()
  await other.unmount()
})

test('/facet motion off drops the backdrop, shader and all; on brings it back', EN, async ($, on) => {
  const sets = catchSets(on)
  await $.command.run({ command: 'facet', args: 'motion off' })
  expect(sets.at(-1)?.backdrop).toBeUndefined()

  await $.command.run({ command: 'facet', args: 'motion on' })
  expect(sets.at(-1)?.backdrop?.scene).toBe('facet-obsidian')
})

test('a pinned look tints its glass; a look that follows the mode keeps the panel color', EN, async ($, on) => {
  const sets = catchSets(on)
  const tints = {}
  for (const look of ['obsidian-dark', 'daylight-crystal', 'warm-charcoal', 'warm-alabaster']) {
    await $.command.run({ command: 'facet', args: look })
    tints[look] = sets.at(-1)?.backdrop?.glass?.tint
  }
  expect(tints).toEqual({
    'obsidian-dark': '#0e0e13',
    'daylight-crystal': '#eef3fa',
    'warm-charcoal': '#181715',
    'warm-alabaster': '#f3efe6',
  })
  await $.command.run({ command: 'facet', args: 'obsidian' })
  expect(sets.at(-1)?.backdrop?.glass).toEqual({ blur: 28, opacity: 0.4 })
})

test('sound is off by default; /facet sound on adds the chimes and off takes them away', EN, async ($, on) => {
  const sets = catchSets(on)
  await $.command.run({ command: 'facet', args: 'obsidian' })
  expect(sets.at(-1)?.sound).toBeUndefined()

  const result = await $.command.run({ command: 'facet', args: 'sound on' })
  expect(result.text).toContain('chimes')
  expect(sets.at(-1)?.sound).toEqual(CHIMES)
  expect(sets.at(-1)?.sound?.ambience).toBeUndefined()

  await $.command.run({ command: 'facet', args: 'sound off' })
  expect(sets.at(-1)?.sound).toBeUndefined()

  const refused = await $.command.run({ command: 'facet', args: 'sound loud' })
  expect(refused.text).toContain('Usage')
})

test('a build that refuses the sound still gets the look, style included', EN, async ($, on) => {
  const sets = []
  const store = new Map([['sound', true]])
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => (store.set(e.key, e.value), { value: undefined }))
  on('theme.set', (_, e) => {
    if (e.sound !== undefined) {
      throw new Error('sound: not taken by this build')
    }
    sets.push(e)

    return { value: { isDrawn: true } }
  })
  await $.command.run({ command: 'facet', args: 'warm' })

  expect(sets.length).toBe(1)
  expect(sets[0].sound).toBeUndefined()
  expect(sets[0].style?.UserMessage).toBeDefined()
})

test('the style sets type rhythm, both messages and the tool row', EN, async ($, on) => {
  const sets = catchSets(on)
  await $.command.run({ command: 'facet', args: 'warm' })
  const style = sets.at(-1)?.style

  expect(style.Text.lineHeight).toBe(24)
  expect(style.Heading.fontWeight).toBe('semibold')
  // The bubble and the tool row are faceted drawings now (facets.js): a nine-slice vector fill.
  expect(style.UserMessage).toMatchObject({ backgroundColor: 'bg-user-message', paddingX: 15, paddingY: 10 })
  expect(style.UserMessage.fill?.vector?.paths?.length).toBeGreaterThan(0)
  expect(style.UserMessage.shadow).toBeDefined()
  expect(style.AssistantMessage).toMatchObject({ lineHeight: 25, letterSpacing: 0.1 })
  expect(style.ToolUse.fill?.vector?.paths?.length).toBeGreaterThan(0)
  // lineHeight is points and never under the font size; every value within ThemeStyle's ranges.
  expect(style.Text.lineHeight).toBeGreaterThanOrEqual(12)
  expect(style.Heading.letterSpacing).toBeGreaterThanOrEqual(-1)
})

test('the crystal spinner takes its lead color and tempo from the mode', EN, async $ => {
  const svgFor = async (mode, word = 'Working') => {
    const ui = await $.ui.mount({
      plugin: 'facet',
      surface: 'desktop',
      component: 'Spinner',
      props: { word, message: null, suffix: '…', mode },
    })
    const source = (await ui.find({ type: 'Svg' }))?.props.source
    await ui.unmount()

    return source
  }
  const requesting = await svgFor('requesting')
  const responding = await svgFor('responding')

  expect(requesting).toContain('data-mode="requesting"')
  expect(requesting).toContain(`animation: turn ${spinnerTempo('requesting').turn}s`)
  expect(responding).toContain(`animation: turn ${spinnerTempo('responding').turn}s`)
  // A tool step still saying Working keeps amber; thinking and named steps keep
  // Claude's own spinner (Modified 2026-12-11).
  expect(await svgFor('tool-use')).toContain(`animation: turn ${spinnerTempo('tool-use').turn}s`)
  expect(await svgFor('thinking')).toBeUndefined()
  expect(await svgFor('tool-use', 'Creating notes.md')).toBeUndefined()
  expect(spinnerTempo('requesting').turn).toBeLessThan(spinnerTempo('thinking').turn)
  // Thinking leads with iris, a tool with amber (obsidian: #9b72cb, #fbbc04).
  expect(crystalFor('obsidian', 'thinking')).toContain('points="9,1 15,6 9,9" fill="#9b72cb"')
  expect(crystalFor('obsidian', 'tool-use')).toContain('points="9,1 15,6 9,9" fill="#fbbc04"')
})


test('the style follows the scheme: a deep shadow on dark, a cool or warm tint on light', EN, async ($, on) => {
  const sets = catchSets(on)
  const shadowOf = async look => {
    await $.command.run({ command: 'facet', args: look })
    return sets.at(-1)?.style?.UserMessage?.shadow?.color
  }

  const dark = await shadowOf('obsidian-dark')
  const light = await shadowOf('daylight-crystal')
  const warmLight = await shadowOf('warm-alabaster')
  // A deep shadow on dark, and a lighter tinted one on light, cool or warm with the palette.
  expect(dark).toBeDefined()
  expect(light).not.toBe(dark)
  expect(warmLight).not.toBe(light)
  expect(sets.at(-1)?.style?.ToolUse?.fill?.vector).toBeDefined()
})

test('/facet blur sets the panels\' blur, stored, and refuses out-of-range values', EN, async ($, on) => {
  const sets = catchSets(on)
  expect((await $.command.run({ command: 'facet', args: 'obsidian' })).text).toContain('blur 28')
  expect(sets.at(-1)?.backdrop?.glass?.blur).toBe(28)

  const result = await $.command.run({ command: 'facet', args: 'blur 12' })
  expect(result.text).toContain('blur 12')
  expect(sets.at(-1)?.backdrop?.glass).toEqual({ blur: 12, opacity: 0.4 })
  // Kept across later changes, as glass is.
  await $.command.run({ command: 'facet', args: 'glass 30' })
  expect(sets.at(-1)?.backdrop?.glass).toEqual({ blur: 12, opacity: 0.3 })
  await $.command.run({ command: 'facet', args: 'blur 0' })
  expect(sets.at(-1)?.backdrop?.glass?.blur).toBe(0)

  const count = sets.length
  for (const bad of ['blur 65', 'blur -1', 'blur 2.5', 'blur', 'blur soft']) {
    expect((await $.command.run({ command: 'facet', args: bad })).text).toContain('Usage: /facet blur <0-64>')
  }
  expect(sets.length).toBe(count)
})

test('a theme not drawn yet (no surface attached) pins no status line and logs nothing', EN, async ($, on) => {
  const store = new Map()
  const statuses = []
  const logs = []
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => (store.set(e.key, e.value), { value: undefined }))
  on('theme.set', () => ({ value: { isDrawn: false, requestId: 'r1', reason: 'no attached desktop or mobile client draws themes' } }))
  on('ui.status', (_, e) => (statuses.push(e), { value: undefined }))
  on('ui.log', (_, e) => (logs.push(e), { value: undefined }))

  const result = await $.command.run({ command: 'facet', args: 'obsidian' })

  expect(result.text).toContain('Obsidian')
  expect(statuses).toEqual([])
  expect(logs).toEqual([])
})

test('any other reason a theme is not drawn goes to the log, never the status line', EN, async ($, on) => {
  const statuses = []
  const logs = []
  on('store.get', (_, e) => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'the theme was cleared' } }))
  on('ui.status', (_, e) => (statuses.push(e), { value: undefined }))
  on('ui.log', (_, e) => (logs.push(JSON.stringify(e)), { value: undefined }))

  await $.command.run({ command: 'facet', args: 'warm' })

  expect(statuses).toEqual([])
  expect(logs.join('\n')).toContain('the theme was cleared')
})

test('the turn waves have kinds of their own, within the range the shader reads', EN, () => {
  expect(PULSE_KINDS).toEqual({ error: 1, done: 2, ask: 3, start: 4, longDone: 5 })
  const base = { palette: 'obsidian', scheme: 'auto', phase: 'idle', tools: 0, contextPercent: 0, rimTone: 'default', aura: 0.7 }
  expect(shaderValues({ ...base, pulse: { n: 7, kind: PULSE_KINDS.longDone } }).kind).toBe(5)
  expect(shaderValues({ ...base, pulse: { n: 7, kind: 9 } }).kind).toBe(5)
  expect(shaderValues({ ...base, pulse: { n: 7, kind: -1 } }).kind).toBe(0)
})

test("a finished turn is an error, a done, or a long task's echo from 15 seconds on", EN, () => {
  expect(LONG_TURN_MS).toBe(15_000)
  expect(finishKind({ failed: true, durationMs: 60_000 })).toBe(PULSE_KINDS.error)
  expect(finishKind({ failed: false, durationMs: 900 })).toBe(PULSE_KINDS.done)
  expect(finishKind({ failed: false, durationMs: 14_999 })).toBe(PULSE_KINDS.done)
  expect(finishKind({ failed: false, durationMs: 15_000 })).toBe(PULSE_KINDS.longDone)
})

test('pinned scenes draw one mode and never flip; the following ones keep prefers-color-scheme', EN, () => {
  expect(FOLLOW_SCENES).toEqual(['obsidian', 'warm'])
  expect(PINNED_SCENES).toEqual(['obsidian-dark', 'obsidian-light', 'warm-dark', 'warm-light'])
  expect(SCENE_NAMES).toEqual([...FOLLOW_SCENES, ...PINNED_SCENES])
  for (const name of FOLLOW_SCENES) {
    expect(sceneSvg(name)).toContain('prefers-color-scheme: light')
  }
  for (const name of PINNED_SCENES) {
    const svg = sceneSvg(name) ?? ''
    expect(svg).not.toContain('prefers-color-scheme')
    expect(svg.length).toBeLessThan(10_000)
    expect(svg).not.toContain('href')
  }
  expect(sceneSvg('obsidian-dark')).toContain('.base { fill: #09090b; }')
  expect(sceneSvg('obsidian-light')).toContain('.base { fill: #e8eef6; }')
  expect(sceneSvg('warm-dark')).toContain('.base { fill: #121110; }')
  expect(sceneSvg('warm-light')).toContain('.base { fill: #ede8dd; }')
  for (const bad of ['obsidian-dusk', 'neon-dark', 'constructor', 'warm-', '']) {
    expect(sceneSvg(bad)).toBeUndefined()
  }
})

test('sceneFor names the pinned scene for a pinned mode and the following one for auto', EN, () => {
  expect(sceneFor('obsidian', 'dark')).toBe('facet-obsidian-dark')
  expect(sceneFor('warm', 'light')).toBe('facet-warm-light')
  expect(sceneFor('warm', 'auto')).toBe('facet-warm')
  expect(sceneFor('neon', 'dark')).toBe('facet-obsidian-dark')
})

test('a pinned scene reaches the backdrop as its own Svg', EN, async $ => {
  const ui = await $.ui.mount({ ...BACKDROP, props: { ...BACKDROP.props, scene: 'facet-warm-light', overrideColorScheme: 'light' } })
  expect((await ui.find({ type: 'Svg' }))?.props.source).toBe(sceneSvg('warm-light'))
  expect((await ui.find({ type: 'Shader' }))?.props.values).toMatchObject({ palette: 0, scheme: 2 })
  await ui.unmount()
})

const IDLE = { palette: 'warm', scheme: 'auto', phase: 'idle', tools: 0, contextPercent: 0, rimTone: 'default', aura: 0.7 }

test('ripple modes are off, home only and everywhere, by name or number; anything else is everywhere', EN, () => {
  expect(RIPPLE_MODES).toEqual(['off', 'home', 'on'])
  expect(['off', 'home', 'on'].map(rippleCode)).toEqual([0, 1, 2])
  expect([0, 1, 2, -3, 7, 1.4].map(rippleCode)).toEqual([0, 1, 2, 0, 2, 1])
  expect([undefined, 'convRipple', NaN].map(rippleCode)).toEqual([2, 2, 2])
})

test('kind packs the event with the ripple mode, home and wallpaper, and unpacks to the same', EN, () => {
  const seen = new Set()
  for (const kind of [0, 1, 2, 3, 4, 5]) {
    for (const ripples of [0, 1, 2]) {
      for (const home of [false, true]) {
        for (const wallpaper of [false, true]) {
          const packed = packKind({ kind, ripples, home, wallpaper })
          expect(Number.isInteger(packed)).toBe(true)
          expect(packed).toBeGreaterThanOrEqual(0)
          // The shader declares kind: [0, 71].
          expect(packed).toBeLessThanOrEqual(71)
          expect(unpackKind(packed)).toEqual({ kind, ripples, home, wallpaper })
          seen.add(packed)
        }
      }
    }
  }
  // Every combination has a code of its own.
  expect(seen.size).toBe(72)
  // Mode 0 is the look before the modes: ripples everywhere, a conversation, no wallpaper.
  expect(packKind({ kind: PULSE_KINDS.done })).toBe(PULSE_KINDS.done)
  expect(packKind({ kind: PULSE_KINDS.done, ripples: 'on', home: false, wallpaper: false })).toBe(2)
  // The 10-bit rounding the app applies over [0, 71] still lands on the right whole number.
  for (let code = 0; code <= 71; code++) {
    const sent = Math.round((code / 71) * 1023) / 1023 * 71
    expect(unpackKind(sent)).toEqual(unpackKind(code))
  }
})

test('shaderValues carries the ripple mode, the home screen and the wallpaper in kind', EN, () => {
  const pulse = { n: 3, kind: PULSE_KINDS.start }
  // Left out, the modes keep today's look and kind is the bare event.
  expect(shaderValues({ ...IDLE, pulse }).kind).toBe(PULSE_KINDS.start)
  // Prism's defaults for this person: ripple on, convRipple off, so home only.
  const home = shaderValues({ ...IDLE, pulse, ripples: 'home', home: true })
  expect(unpackKind(home.kind)).toEqual({ kind: PULSE_KINDS.start, ripples: 1, home: true, wallpaper: false })
  const talk = shaderValues({ ...IDLE, pulse, ripples: 'home', home: false, wallpaper: true })
  expect(unpackKind(talk.kind)).toEqual({ kind: PULSE_KINDS.start, ripples: 1, home: false, wallpaper: true })
  expect(unpackKind(shaderValues({ ...IDLE, pulse, ripples: 'off' }).kind).ripples).toBe(0)
  // Still 8 values, and the others are untouched by the modes.
  const values = shaderValues({ ...IDLE, pulse, ripples: 0, home: true, wallpaper: true })
  expect(Object.keys(values).sort()).toEqual(['aura', 'context', 'kind', 'palette', 'pulse', 'rimTone', 'scheme', 'work'])
  expect(values).toMatchObject({ palette: 1, scheme: 0, work: 0, context: 0, rimTone: 0, aura: 0.7, pulse: 3 })
  // A bad event still clamps before it is packed.
  expect(unpackKind(shaderValues({ ...IDLE, pulse: { n: 1, kind: 9 }, ripples: 'home', home: true }).kind).kind).toBe(5)
  expect(unpackKind(shaderValues({ ...IDLE, pulse: { n: 1, kind: -2 }, wallpaper: true }).kind).kind).toBe(0)
})
