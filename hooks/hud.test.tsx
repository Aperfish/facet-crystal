// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism's companion stage)
// Modified 2026-12-05: mount companions in floating BesidePrompt Client (Clawd left, Cat right)
// and verify AbovePrompt renders no frosted backing card while motion is on.
// Modified 2026-12-05: check drag position, dangle and flat in the Client's drawing.
// Modified 2026-12-05: cover original expression glyphs, pointer tracking and reduced motion.
// Modified 2026-12-05: the question mark is thinking's alone; Clawd thinks tilted, and works
// while a tool call streams.
// Modified 2026-12-06: verify the bundled companions, fallback SVGs and legacy solo mode.
// Modified 2026-12-06: waits counted in frames of the 60 fps clock.
// Modified 2026-12-06: the companions doze after 3 minutes idle (2 in the quiet hours), not 45 s (30 s).
// Modified 2026-12-06: sizes read from the stage's own cell and row limits; tiles sit on whole
// Modified 2026-12-06: these tests read Facet's text in Simplified Chinese, whatever the machine's locale.
// Modified 2026-12-11: the crystal shows for the bare Working word only; thinking and named steps keep Claude's own spinner.
// CSS px, so a tile is where its pixel is to within half a px.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import { catSvg, clawdSvg, DOZE_DAY_MS, DOZE_NIGHT_MS, prismDozeMs } from './pets.js'
import { FRAME_MS, homeStage, PetStage, STAGE_MAX_ROWS, stageSize } from './pets-stage'
import { CELL_H, CELL_W } from './pet-touch'
import { PIXEL_CLIPS } from './clean-pixels.js'
import { companionsSvg } from './companions.js'
import { formatTokens, pillSegments, rimSvg } from './hud.js'
import { SETTINGS_PANE, SETTINGS_TITLE, USAGE_PANE, USAGE_TITLE } from './panes-ids.js'

// Facet's text in Simplified Chinese here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'zh-CN'
// The mod itself runs apart from this file: its language comes from its settings page.
const ZH = { options: { lang: 'zh-cn' } } as const

const BAND = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6, bodyColumns: 120 },
} as const

const BESIDE = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'BesidePrompt',
  props: { maxColumns: 0, floatRows: 8, floatColumns: 80, isWorking: false },
} as const

/** What the engine answers beneath the mod for a turn's start and end. */
function turns(on) {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
}

/** Every Svg's alt as drawn (an ElementQuery matches type, key and text only, never alt). */
const alts = async ui => (await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)

const STAGE = 'facet-pet-stage'
/** The clock moved on to the first frame at or after `ms`, whatever the frame rate. */
const onFrames = (ms: number) => Math.ceil(ms / FRAME_MS - 1e-6) * FRAME_MS
const home = homeStage(stageSize(Math.min(44, Math.floor(BESIDE.props.floatColumns - 2)), Math.min(STAGE_MAX_ROWS, BESIDE.props.floatRows)))

async function stageProps(ui) {
  const client = await ui.find({ type: 'Client', key: STAGE })
  return client?.props?.props
}

function petPoint(id, button = 'left') {
  return { x: Math.floor(home[id].x), y: Math.ceil(home.rows) - 2, button, in: STAGE }
}

async function clickPet(ui, id) {
  const point = petPoint(id)
  await ui.pointer({ ...point, type: 'down' })
  await ui.pointer({ ...point, type: 'up' })
  await ui.advance(FRAME_MS)
}

test('AbovePrompt leaves no frosted pet card, and BesidePrompt floats Clawd left of the cat with zero flow width', ZH, async $ => {
  const band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Client', key: STAGE })).toBeUndefined()
  expect(await band.find({ type: 'Svg' })).toBeUndefined()
  await band.unmount()

  expect(home.clawd.x).toBeLessThan(home.cat.x)

  const ui = await $.ui.mount(BESIDE)
  const floatBox = await ui.find({ type: 'Box', key: 'facet-pets-float' })
  expect(floatBox?.props?.anchor).toBe('above')
  expect(floatBox?.props?.bottom).toBe(0)
  const p = await stageProps(ui)
  expect(p?.petMode).toBe('duo')
  expect(p?.clawdBase).toBe('rest')
  expect(p?.catBase).toBe('rest')
  expect((await ui.findAll({ type: 'Box', in: STAGE })).some(b => typeof b.props?.backgroundColor === 'string')).toBe(true)
  await ui.unmount()
})

test('while Clawd works the cat sleeps, and Clawd thinks', ZH, async ($, on) => {
  turns(on)
  const working = { ...BESIDE, props: { ...BESIDE.props, isWorking: true } }
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const ui = await $.ui.mount(working)
  const p = await stageProps(ui)

  expect(p?.clawdBase).toBe('thinking')
  expect(p?.catBase).toBe('asleep')
  await ui.unmount()
})

test('Clawd writes during visible output without changing the streamed chunks', ZH, async ($, on) => {
  turns(on)
  on('clock.now', () => ({ value: 0 }))
  on('turn.step', async function* (_, e) {
    yield { kind: 'thinking', index: 0, text: 'thinking' }
    yield { kind: 'text', index: 1, text: 'answer' }
    return { turnId: e.turnId, index: e.index, answer: 'answer', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const ui = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, isWorking: true } })
  const step = $.turn.step({ turnId: 't1', index: 0, model: 'test', messageCount: 1 })
  expect((await step.next()).value).toMatchObject({ kind: 'thinking', text: 'thinking' })
  expect((await stageProps(ui))?.clawdBase).toBe('thinking')
  expect((await step.next()).value).toMatchObject({ kind: 'text', text: 'answer' })
  expect((await stageProps(ui))?.clawdBase).toBe('typing')
  expect(await step.next()).toMatchObject({ done: true, value: { answer: 'answer' } })
  expect((await stageProps(ui))?.clawdBase).toBe('thinking')
  await ui.unmount()
})

test('Prism turn-end reactions: short hop, >=15s aura-complete happy, error, and abort', ZH, async ($, on) => {
  turns(on)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  await $.turn.complete({ reason: 'answer', answer: 'done', durationMs: 900, isAborted: false, turnId: 't1' })
  const ui = await $.ui.mount(BESIDE)
  const p = await stageProps(ui)

  expect(p?.clawdBase).toBe('rest')
  expect(p?.clawdLead).toBe('hop')
  expect(p?.catBase).toBe('rest')
  expect(p?.catLead).toBe('hop')
  await ui.unmount()

  await $.turn.start({ text: 'long task', turnId: 't1b' })
  await $.turn.complete({ reason: 'answer', answer: 'done', durationMs: 16_000, isAborted: false, turnId: 't1b' })
  const auraUi = await $.ui.mount(BESIDE)
  expect((await stageProps(auraUi))?.clawdLead).toBe('happy')
  expect((await stageProps(auraUi))?.catLead).toBe('happy')
  await auraUi.unmount()

  await $.turn.start({ text: 'again', turnId: 't2' })
  await $.turn.complete({ reason: 'error', answer: '', durationMs: 900, isAborted: false, turnId: 't2' })
  const again = await $.ui.mount(BESIDE)
  expect((await stageProps(again))?.clawdBase).toBe('angry')
  expect((await stageProps(again))?.clawdLead).toBe('error')
  expect((await stageProps(again))?.catLead).toBe('worry')
  await again.unmount()

  await $.turn.start({ text: 'stop', turnId: 't3' })
  await $.turn.complete({ reason: 'aborted', answer: '', durationMs: 400, isAborted: true, turnId: 't3' })
  const stopped = await $.ui.mount(BESIDE)
  expect((await stageProps(stopped))?.clawdBase).toBe('rest')
  expect((await stageProps(stopped))?.clawdLead).toBe('worry')
  expect((await stageProps(stopped))?.catLead).toBe('worry')
  await stopped.unmount()
})

test('a click on the cat changes the cat alone; Clawd answers his own clicks', ZH, async $ => {
  const ui = await $.ui.mount(BESIDE)
  const clawdNonceBefore = (await stageProps(ui))?.clawdNonce

  await clickPet(ui, 'cat')
  expect((await stageProps(ui))?.catLead).toBe('poke')
  expect((await stageProps(ui))?.clawdNonce).toBe(clawdNonceBefore)

  await clickPet(ui, 'cat')
  expect((await stageProps(ui))?.catLead).toBe('hop')
  await ui.post({
    type: 'stage', frame: null, cues: { cat: { kind: 'tickle', idleMs: null, mirror: false } },
  }, { in: STAGE })
  expect((await stageProps(ui))?.catLead).toBe('tickle')
  expect((await stageProps(ui))?.clawdNonce).toBe(clawdNonceBefore)

  await clickPet(ui, 'clawd')
  expect((await stageProps(ui))?.clawdLead).toBe('poke')
  expect((await stageProps(ui))?.catLead).toBe('tickle')
  await ui.unmount()
})

test('four quick clicks tickle', ZH, async $ => {
  const ui = await $.ui.mount(BESIDE)
  for (let i = 0; i < 4; i++) {
    await clickPet(ui, 'clawd')
  }
  expect((await stageProps(ui))?.clawdLead).toBe('tickle')
  await ui.unmount()
})

test('a reaction plays over work, and stops once the work moves on', ZH, async ($, on) => {
  turns(on)
  const working = { ...BESIDE, props: { ...BESIDE.props, isWorking: true } }
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const ui = await $.ui.mount(working)
  await clickPet(ui, 'clawd')
  expect((await stageProps(ui))?.clawdLead).toBe('poke')
  await ui.unmount()

  await $.turn.complete({ reason: 'answer', answer: 'done', durationMs: 900, isAborted: false, turnId: 't1' })
  await $.turn.start({ text: 'next', turnId: 't2' })
  const next = await $.ui.mount(working)
  expect((await stageProps(next))?.clawdLead).toBeNull()
  await next.unmount()
})

test('holding a pet plays the heart and releasing does not play a second gesture', ZH, async $ => {
  const ui = await $.ui.mount(BESIDE)
  const point = petPoint('cat')

  await ui.pointer({ ...point, type: 'down' })
  await ui.advance(onFrames(360))
  const nonceAfterHold = (await stageProps(ui))?.catNonce
  expect((await stageProps(ui))?.catLead).toBe('poke')
  await ui.pointer({ ...point, type: 'up' })
  await ui.advance(FRAME_MS)
  expect((await stageProps(ui))?.catNonce).toBe(nonceAfterHold)
  await ui.unmount()
})

test('a right-click feeds and dragging moves the cat without petting it', ZH, async $ => {
  const ui = await $.ui.mount(BESIDE)
  const right = petPoint('cat', 'right')
  await ui.pointer({ ...right, type: 'down' })
  await ui.pointer({ ...right, type: 'up' })
  await ui.advance(FRAME_MS)
  expect((await stageProps(ui))?.catLead).toBe('feedDonut')

  const left = petPoint('cat')
  const clawdNonceBefore = (await stageProps(ui))?.clawdNonce
  await ui.pointer({ ...left, type: 'down' })
  await ui.pointer({ ...left, x: left.x - 4, type: 'move' })
  await ui.advance(FRAME_MS)
  const p = await stageProps(ui)
  expect(p?.initial).toBeNull()
  expect(p?.clawdNonce).toBe(clawdNonceBefore)
  await ui.pointer({ ...left, x: left.x - 4, type: 'up' })
  await ui.unmount()
})

/** Compare the tile geometry without tying the frame to one world position. */
async function spriteShape(ui, id) {
  const tiles = (await ui.findAll({ type: 'Box', in: STAGE })).filter(tile => typeof tile.props?.key === 'string' &&
    new RegExp(`^${id}-[0-9]+$`).test(tile.props.key))
  const [first] = tiles
  const unit = (value: number, pitch: number) => Math.round(value / pitch)
  return tiles.map(({ props }) => [
    unit(props.left - first.props.left, CELL_W),
    unit(props.top - first.props.top, CELL_H),
    unit(props.width, CELL_W),
    unit(props.height, CELL_H),
  ])
}

function expectedShape(rects) {
  return rects.map(([x, y, width, height]) => [x - rects[0][0], y - rects[0][1], width, height])
}

test('the Client follows the pointer, animates both dangle rigs, then saves each flat landing', ZH, async ($, on) => {
  // Reset between companions and leave room on the floor, clear of the stacking target.
  // Each is thrown toward its own wall, away from the other: Clawd left, the cat right.
  const startFrame = { ...home, cat: { ...home.cat, x: 32 }, clawd: { ...home.clawd, x: 12 } }
  let saved = { value: startFrame, version: 1 }
  on('state.get', (_, event, next) => event.key === 'prismStage' ? { value: saved } : next(event))
  on('state.set', (_, event, next) => {
    if (event.key !== 'prismStage') return next(event)
    saved = { value: event.value, version: saved.version + 1 }
    return { value: { isSet: true, version: saved.version } }
  })
  for (const id of ['clawd', 'cat']) {
    saved = { value: startFrame, version: saved.version + 1 }
    const ui = await $.ui.mount(BESIDE)
    const initial = await stageProps(ui)
    const start = initial.initial?.[id] ?? home[id]
    const point = { ...petPoint(id), x: Math.floor(start.x) }
    const away = id === 'clawd' ? -4 : 4
    const lifted = { ...point, x: point.x + away, y: point.y - 1 }
    const firstKey = `${id}-0`
    await ui.pointer({ ...point, type: 'down' })
    await ui.pointer({ ...lifted, type: 'move' })
    await ui.advance(FRAME_MS)
    const dangle = PIXEL_CLIPS[id].dangle.frames[0].rects
    const [x, y] = dangle[0]
    const tile = await ui.find({ type: 'Box', key: firstKey, in: STAGE })
    expect(Math.abs(tile.props.left - (start.x + away + (x - 8) * CELL_W))).toBeLessThan(1 / 16 + 0.001)
    expect(Math.abs(tile.props.top - (home.rows - 1 + (y - 10) * CELL_H))).toBeLessThan(1 / 40 + 0.001)
    expect(await spriteShape(ui, id)).toEqual(expectedShape(dangle))

    await ui.advance(onFrames(PIXEL_CLIPS[id].dangle.frames[0].ms) - FRAME_MS)
    expect(await spriteShape(ui, id)).toEqual(expectedShape(PIXEL_CLIPS[id].dangle.frames[1].rects))
    expect((await stageProps(ui)).initial).toEqual(initial.initial)

    await ui.pointer({ ...lifted, type: 'up' })
    let landed = saved.value[id]
    for (let tick = 0; tick < 150 && (landed?.x === start.x || landed?.lift !== 0 || landed?.moving); tick++) {
      await ui.advance(FRAME_MS)
      landed = saved.value[id]
    }
    expect(landed?.x).not.toBe(start.x)
    expect(landed).toMatchObject({ lift: 0, moving: false })
    expect(await spriteShape(ui, id)).toEqual(expectedShape(PIXEL_CLIPS[id].flat.frames[0].rects))

    await ui.advance(300)
    expect(await spriteShape(ui, id)).not.toEqual(expectedShape(PIXEL_CLIPS[id].flat.frames[0].rects))
    await ui.unmount()
  }
})

test('the companions doze after 3 minutes idle by day and 2 in the quiet hours', ZH, () => {
  expect([DOZE_DAY_MS, DOZE_NIGHT_MS]).toEqual([180_000, 120_000])
  expect(prismDozeMs(22)).toBe(DOZE_DAY_MS)
  expect(prismDozeMs(23)).toBe(DOZE_NIGHT_MS)
  expect(prismDozeMs(4)).toBe(DOZE_NIGHT_MS)
  expect(prismDozeMs(5)).toBe(DOZE_DAY_MS)
  expect(clawdSvg('rest')).toContain('animation: sec2 180000ms step-end 0ms 1 forwards')
  expect(clawdSvg('rest', null, 0, 30_000)).toContain('animation: sec2 30000ms step-end 0ms 1 forwards')
  expect(catSvg('rest')).toContain('20.0000% { opacity: 1; } 40.0000% { opacity: 0; }')
  expect(catSvg('asleep', 'poke')).toContain('18900ms step-end 1100ms 1 forwards')
  expect(clawdSvg('rest', 'happy')).toContain('step-end 1600ms 1 forwards')
  expect(clawdSvg('rest', 'hop')).toContain('animation: hop-height 700ms')
})

test('/facet pets duo draws Shard and Mochi, and /facet usage|settings open panes', ZH, async ($, on) => {
  const opened = []
  on('store.set', () => ({ value: undefined }))
  on('ui.open', (_, e) => {
    opened.push([e.id, e.title])
    return { value: { isPlaced: true } }
  })
  await $.command.run({ command: 'facet', args: 'pets duo' })
  const ui = await $.ui.mount(BESIDE)

  expect((await stageProps(ui))?.petMode).toBe('duo')
  expect((await ui.findAll({ type: 'Box', in: STAGE })).some(b => b.props?.backgroundColor === '#d97757')).toBe(true)
  await ui.unmount()

  await $.command.run({ command: 'facet', args: 'pets clawd' })
  const solo = await $.ui.mount(BESIDE)
  expect((await stageProps(solo))?.petMode).toBe('shard')
  expect(await solo.find({ type: 'Box', key: 'cat-0', in: STAGE })).toBeUndefined()
  await solo.unmount()

  await $.command.run({ command: 'facet', args: 'usage' })
  await $.command.run({ command: 'facet', args: 'settings' })
  expect(opened).toEqual([[USAGE_PANE, USAGE_TITLE], [SETTINGS_PANE, SETTINGS_TITLE]])
})

test('a survey keeps the band to itself', ZH, async $ => {
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true } })

  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})

test('right-clicking a selection offers /btw, which fills the prompt', ZH, async ($, on) => {
  const filled: string[] = []
  on('prompt.fill', (_, e) => {
    filled.push(e.text)

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  const ui = await $.ui.mount({
    plugin: 'facet',
    surface: 'desktop',
    component: 'ContextMenu',
    props: { selection: { text: 'line one\nline two' } },
  })
  await ui.press({ key: 'facet-btw' })

  expect(filled).toEqual(['/btw 关于这段：\n> line one\n> line two\n\n'])
  await ui.unmount()
})

test('the spinner shows the crystal and keeps the word', ZH, async $ => {
  const ui = await $.ui.mount({
    plugin: 'facet',
    surface: 'desktop',
    component: 'Spinner',
    props: { word: 'Working', message: null, suffix: '…', mode: 'requesting' },
  })

  expect(await alts(ui)).toContain('Working')
  await ui.unmount()
})

test('only the bare Working word gets the crystal; thinking and named steps keep Claude\'s own spinner', ZH, async $ => {
  const crystal = async (mode, word) => {
    const ui = await $.ui.mount({
      plugin: 'facet',
      surface: 'desktop',
      component: 'Spinner',
      props: { word, message: null, suffix: '…', mode },
    })
    const svg = await ui.find({ type: 'Svg' })
    await ui.unmount()

    return svg !== undefined
  }

  // The desktop pairs 處理中 with requesting and tool-use alike.
  expect(await crystal('requesting', '處理中')).toBe(true)
  expect(await crystal('tool-use', '處理中')).toBe(true)
  expect(await crystal('responding', 'Working')).toBe(true)
  expect(await crystal('thinking', '處理中')).toBe(false)
  expect(await crystal('tool-use', '正在執行 指令')).toBe(false)
  expect(await crystal('requesting', 'Printing the probe entries')).toBe(false)
})

test('pill text follows Prism', ZH, () => {
  expect(formatTokens(986)).toBe('986')
  expect(formatTokens(87_800_000)).toBe('87.8M')
  expect(
    pillSegments({
      turns: 26, steps: 986, tokens: 87_800_000, cacheRead: 91, inputTotal: 100,
      tps: 186.4, contextPercent: 40, fiveHour: 34, weekly: null,
    }),
  ).toEqual(['26 轮 986 步', '186 tok/s', '87.8M tok', '缓存命中 91%', '5h 34%'])
})

test('band art stays pure vector', ZH, () => {
  for (const palette of ['obsidian', 'warm'] as const) {
    const gestures = ['poke', 'hop', 'tickle', 'feedDonut', 'feedCoffee', 'land', 'stack', 'lookNod', 'chatGreet', 'readAlong', 'catRub']
    const clawd = ['rest', 'thinking', 'typing', 'compacting'].flatMap(base =>
      [null, 'happy', 'error', ...gestures].map(lead => clawdSvg(base, lead)))
    const cat = ['rest', 'asleep'].flatMap(base => [null, 'wake', 'settle', ...gestures].map(lead => catSvg(base, lead)))
    for (const svg of [rimSvg(palette, true), companionsSvg({ palette, mode: 'working' }), ...clawd, ...cat]) {
      expect(svg).not.toContain('<image')
      expect(svg).not.toContain('href')
      expect(svg).not.toContain('script')
      expect(svg.length).toBeLessThan(60_000)
    }
  }
})

test('Prism typing reactions: normal text writes, ? tilts, ! perks up, and typing clears angry', ZH, async ($, on) => {
  let now = 1000
  on('clock.now', () => ({ value: now }))
  on('prompt.change', (_, e) => ({ text: e.text }))
  turns(on)
  await $.turn.start({ text: 'fail', turnId: 't1' })
  await $.turn.complete({ reason: 'error', answer: '', durationMs: 200, isAborted: false, turnId: 't1' })

  await $.prompt.change({ text: 'hello', cursor: 5, origin: { kind: 'insert' } })
  const ui = await $.ui.mount(BESIDE)
  expect((await stageProps(ui))?.clawdBase).toBe('rest')
  expect((await stageProps(ui))?.clawdLead).toBe('typeWrite')

  await $.prompt.change({ text: 'hello?', cursor: 6, origin: { kind: 'insert' } })
  expect((await stageProps(ui))?.clawdLead).toBe('tilt')

  await $.prompt.change({ text: 'hello!', cursor: 6, origin: { kind: 'insert' } })
  expect((await stageProps(ui))?.clawdLead).toBe('wow')
  await ui.unmount()
})

test('Prism prompt.submit salutes on plain send and runs slash-command theaters without turn.start clearing them', ZH, async ($, on) => {
  let now = 5000
  on('clock.now', () => ({ value: now }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  turns(on)

  await $.prompt.submit({ text: 'please explain', attachments: [] })
  await $.turn.start({ text: 'please explain', turnId: 't1' })
  const ui = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, isWorking: true } })
  expect((await stageProps(ui))?.clawdLead).toBe('salute')
  expect((await stageProps(ui))?.catLead).toBe('lookNod')
  await ui.unmount()

  now += 2000
  await $.prompt.submit({ text: '/compact', command: { name: 'compact', args: '' }, attachments: [] })
  const compactUi = await $.ui.mount(BESIDE)
  expect((await stageProps(compactUi))?.clawdLead).toBe('slashCompact')
  expect((await stageProps(compactUi))?.catLead).toBe('slashCompact')
  expect((await stageProps(compactUi))?.catMirror).toBe(true)
  await compactUi.unmount()

  now += 2000
  await $.prompt.submit({ text: '/learn', command: { name: 'learn', args: '' }, attachments: [] })
  const learnUi = await $.ui.mount(BESIDE)
  expect((await stageProps(learnUi))?.clawdLead).toBe('slashLearnBulb')
  expect((await stageProps(learnUi))?.catLead).toBe('slashLearnBook')
  await learnUi.unmount()
})

test('Prism tool, spawn, pane, copy, model/effort and high-context reactions match upstream', ZH, async ($, on) => {
  let now = 700_000
  let contextPercent = 30
  on('clock.now', () => ({ value: now }))
  on('tool.call', () => ({ result: { ok: true } }))
  on('agent.spawn', () => ({ model: 'claude-sonnet-5-5', agentId: 'a1' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.copy', () => ({ value: { isCopied: true } }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.render', { component: 'AssistantMessage' }, ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>{e.props.text}</Text>
  })
  on('session.usage', () => ({
    value: {
      context: { percent: contextPercent, tokens: 1000, window: 512000 },
      rateLimits: [],
    },
  }))
  on('turn.step', async function* (_, e) {
    yield { kind: 'text', index: 0, text: 'ok' }
    return {
      turnId: e.turnId,
      index: e.index,
      answer: 'ok',
      toolUses: [],
      stopReason: 'end_turn',
      usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    }
  })
  turns(on)

  await $.turn.start({ text: 'work', turnId: 't1' })
  const ui = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, isWorking: true } })

  await $.tool.call({ tool: 'Edit', input: {} })
  expect((await stageProps(ui))?.clawdLead).toBe('salute')

  await $.agent.spawn({ prompt: 'inspect' })
  expect((await stageProps(ui))?.clawdLead).toBe('gaze')
  expect((await stageProps(ui))?.catLead).toBe('gaze')

  await $.tool.call({ tool: 'AskUserQuestion', input: {} })
  expect((await stageProps(ui))?.clawdLead).toBe('tilt')
  expect((await stageProps(ui))?.catLead).toBe('gaze')

  await $.command.run({ command: 'facet', args: 'usage' })
  expect((await stageProps(ui))?.clawdLead).toBe('gaze')
  expect((await stageProps(ui))?.catLead).toBe('gaze')

  const codeBlock = Array.from({ length: 50 }, (_, i) => `const x${i} = ${i}`).join('\n')
  const msg = await $.ui.mount({
    plugin: 'facet',
    surface: 'desktop',
    component: 'AssistantMessage',
    requestId: 'msg-copy',
    props: { text: `\`\`\`ts\n${codeBlock}\n\`\`\``, isFirstOfReply: true },
  })
  await msg.press({ key: 'facet-copy-0' })
  await msg.unmount()
  expect((await stageProps(ui))?.clawdLead).toBe('codeCopied')
  await ui.unmount()

  const s1 = $.turn.step({ turnId: 't1', index: 0, model: 'claude-sonnet-5-5', effort: 'medium', messageCount: 1 })
  while (!(await s1.next()).done) {}

  const idleUi = await $.ui.mount(BESIDE)
  const s2 = $.turn.step({ turnId: 't1', index: 1, model: 'claude-opus-5-5', effort: 'medium', messageCount: 1 })
  while (!(await s2.next()).done) {}
  expect((await stageProps(idleUi))?.clawdLead).toBe('gaze')

  contextPercent = 90
  const s3 = $.turn.step({ turnId: 't1', index: 2, model: 'claude-opus-5-5', effort: 'high', messageCount: 1 })
  while (!(await s3.next()).done) {}
  expect((await stageProps(idleUi))?.clawdLead).toBe('worry')
  await idleUi.unmount()
})

const bubble = (ui, id, kind) => ui.find({ type: 'Box', key: `${id}-bubble-${kind}`, in: STAGE })

test('Clawd tilts to a question without a question mark, and reports a failed tool, the cat unchanged', ZH, async ($, on) => {
  on('clock.now', () => ({ value: 0 }))
  on('tool.call', (_, e) => e.tool === 'Edit' ? { result: {}, isError: true, text: 'failed' } : { result: {} })
  const ui = await $.ui.mount(BESIDE)

  await $.tool.call({ tool: 'AskUserQuestion', input: {} })
  expect((await stageProps(ui))?.clawdLead).toBe('tilt')
  expect(await bubble(ui, 'clawd', 'question')).toBeUndefined()
  expect(await bubble(ui, 'cat', 'question')).toBeUndefined()
  await $.tool.call({ tool: 'Edit', input: {} })
  expect(await bubble(ui, 'clawd', 'bang')).toBeDefined()
  expect(await bubble(ui, 'clawd', 'question')).toBeUndefined()
  expect(await bubble(ui, 'cat', 'bang')).toBeUndefined()

  await ui.advance(1000)
  expect(await bubble(ui, 'clawd', 'bang')).toBeUndefined()
  await ui.unmount()
})

test('Clawd thinks while the cat sleeps; reduced motion holds the visible Z glyph', ZH, async $ => {
  const ui = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, isWorking: true } })
  const first = await bubble(ui, 'cat', 'sleep')
  expect(first).toBeDefined()
  expect(await bubble(ui, 'clawd', 'question')).toBeDefined()

  await ui.advance(400)
  const next = await bubble(ui, 'cat', 'sleep')
  expect(next.props.top).not.toBe(first.props.top)
  await ui.setMotionReduced(true)
  const stationary = await bubble(ui, 'cat', 'sleep')
  expect(stationary).toBeDefined()
  await ui.advance(400)
  expect((await bubble(ui, 'cat', 'sleep')).props).toEqual(stationary.props)
  expect(await bubble(ui, 'clawd', 'question')).toBeDefined()
  await ui.unmount()
})

test('Clawd keeps a static doze Z with reduced motion while the resting cat has no bubble', ZH, async $ => {
  const ui = await $.ui.mount(BESIDE)
  await ui.setMotionReduced(true)
  // The test clock fires at most 10,000 ticks a call: a few minutes go in quarters.
  for (let i = 0; i < 4; i++) await ui.advance((DOZE_DAY_MS + 1_000) / 4)

  expect(await bubble(ui, 'clawd', 'sleep')).toBeDefined()
  expect(await bubble(ui, 'cat', 'sleep')).toBeUndefined()
  await ui.unmount()
})

test('cat taps alternate surprise and curiosity, and petting shows a single heart', ZH, async $ => {
  const ui = await $.ui.mount(BESIDE)
  await clickPet(ui, 'cat')
  expect(await bubble(ui, 'cat', 'bang')).toBeDefined()
  await clickPet(ui, 'cat')
  expect(await bubble(ui, 'cat', 'question')).toBeDefined()
  expect(await bubble(ui, 'cat', 'bang')).toBeUndefined()
  const point = petPoint('cat')
  await ui.pointer({ ...point, type: 'down' })
  await ui.advance(onFrames(360))
  expect(await bubble(ui, 'cat', 'heart')).toBeDefined()
  const boxes = await ui.findAll({ type: 'Box', in: STAGE })
  expect(boxes.filter(box => box.props.key === 'cat-bubble-heart')).toHaveLength(1)
  expect(boxes.some(box => /^cat-\d+$/.test(box.props.key ?? '') && box.props.backgroundColor === '#cc4f45')).toBe(false)
  await ui.pointer({ ...point, type: 'up' })
  await ui.unmount()
})

test('a lifted cat takes its heart with the pointer and a throw changes it to surprise', ZH, async $ => {
  const ui = await $.ui.mount(BESIDE)
  const point = petPoint('cat')
  await ui.pointer({ ...point, type: 'down' })
  await ui.pointer({ ...point, x: point.x - 3, y: point.y - 1, type: 'move' })
  await ui.advance(FRAME_MS)
  const first = await bubble(ui, 'cat', 'heart')
  await ui.pointer({ ...point, x: point.x - 7, y: point.y - 2, type: 'move' })
  await ui.advance(FRAME_MS)
  const next = await bubble(ui, 'cat', 'heart')
  expect(next.props.left - first.props.left).toBe(-4)
  expect(Math.abs(next.props.top - first.props.top + 1)).toBeLessThan(0.001)
  await ui.unmount()

  const stage = new PetStage({ columns: 44, rows: 5.5, busy: false, dozeMs: 45_000, initial: null })
  const origin = { x: stage.frame.cat.x, y: stage.frame.rows - 1 }
  const lifted = { x: origin.x - 8, y: origin.y - 1.5 }
  stage.press(origin, 0)
  stage.move(lifted, false, 16)
  expect(stage.catBubble()).toBe('heart')
  stage.release(lifted, false, 24)
  expect(stage.catBubble()).toBe('bang')
})

test('user typing resets the doze timer and wakes sleeping companions cleanly', ZH, async ($, on) => {
  let now = 1000
  on('clock.now', () => ({ value: now }))
  on('prompt.change', (_, e) => ({ text: e.text }))
  const ui = await $.ui.mount(BESIDE)
  await ui.setMotionReduced(true)

  await ui.advance(28_000)
  now += 28_000
  await $.prompt.change({ text: 'still active', cursor: 12, origin: { kind: 'insert' } })

  // Awake short of either threshold since the typing; asleep past both, by day or night.
  await ui.advance(DOZE_NIGHT_MS - 2_000)
  expect(await bubble(ui, 'clawd', 'sleep')).toBeUndefined()

  await ui.advance(DOZE_DAY_MS - DOZE_NIGHT_MS + 3_000)
  expect(await bubble(ui, 'clawd', 'sleep')).toBeDefined()

  now += DOZE_DAY_MS + 1_000
  await $.prompt.change({ text: 'wake up', cursor: 7, origin: { kind: 'insert' } })
  expect(await bubble(ui, 'clawd', 'sleep')).toBeUndefined()
  await ui.unmount()
})

test('stale completion cheers do not replay on remount', ZH, async ($, on) => {
  let now = 10_000
  on('clock.now', () => ({ value: now }))
  turns(on)

  await $.turn.start({ text: 'long work', turnId: 't-stale' })
  await $.turn.complete({ reason: 'answer', answer: 'done', durationMs: 16_000, isAborted: false, turnId: 't-stale' })

  now += 5_000
  const ui = await $.ui.mount(BESIDE)
  const p = await stageProps(ui)
  expect(p?.clawdLead).toBeNull()
  expect(p?.catLead).toBeNull()
  await ui.unmount()
})

test('thinking Clawd holds the final question pose from the first frame; a streaming tool call is work', ZH, async ($, on) => {
  turns(on)
  on('clock.now', () => ({ value: 0 }))
  on('turn.step', async function* (_, e) {
    yield { kind: 'thinking', index: 0, text: 'hmm' }
    yield { kind: 'tool', index: 1, id: 'toolu_1', name: 'Write' }
    yield { kind: 'input', index: 1, json: '{"file_path":"a.txt","content":"' }
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'tool_use', usage: null }
  })
  await $.turn.start({ text: 'write it', turnId: 't1' })
  const ui = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, isWorking: true } })
  const step = $.turn.step({ turnId: 't1', index: 0, model: 'test', messageCount: 1 })

  await step.next()
  expect((await stageProps(ui))?.clawdBase).toBe('thinking')
  const question = await bubble(ui, 'clawd', 'question')
  const pixels = async () => (await ui.findAll({ type: 'Box', in: STAGE }))
    .filter(({ props }) => props.key?.startsWith('clawd-question-pixel-'))
    .map(({ props }) => props)
  const first = await pixels()
  expect(question).toBeDefined()
  expect(first.some(p => p.backgroundColor === '#a7a39c')).toBe(true)
  expect(first.some(p => p.backgroundColor === '#d97757')).toBe(true)
  expect(clawdSvg('thinking')).toContain('transform="rotate(-3 8 10)"')
  expect(clawdSvg('thinking')).not.toContain('@keyframes')

  // Both the placement and the drawing hold through the former turn and the old loop.
  await ui.advance(onFrames(1330))
  expect((await bubble(ui, 'clawd', 'question'))?.props).toEqual(question.props)
  expect(await pixels()).toEqual(first)

  await step.next()
  expect((await stageProps(ui))?.clawdBase).toBe('typing')
  expect(await bubble(ui, 'clawd', 'question')).toBeUndefined()
  while (!(await step.next()).done) {}
  await ui.unmount()
})
