// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism pointer interactions, idle duets, Clawd and cat pixel rigs, dual-mascot-rig.js)
// Modified 2026-12-05: new tests for the pet stage fixes (cat wake clip, solo stage, runtime
// cleanup, scheme-aware bubble ink), Facet's own Shard and Mochi clips and the extra bubbles.
// Modified 2026-12-06: verify the original sprites, full theater and legacy mode migration.
// Modified 2026-12-06: Prism's daily theater between duets, on a solo stage too.
// Modified 2026-12-06: these tests read Facet's text in Simplified Chinese, whatever the machine's locale.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import { CLEAN_NAMES, PIXEL_CLIPS as CLEAN, PIXEL_PALETTE as CLEAN_DARK, PIXEL_PALETTE_LIGHT as CLEAN_LIGHT } from './clean-pixels.js'
import { DAILY_POOL, FRAME_MS, homeStage, isStageDuet, isStageTheater, PetStage, pickDaily, stageSize } from './pets-stage'
import { leadSymbol, libraryFor, MAX_PET_RUNTIMES, petRuntimeCount, stagePropsOf, CURIOSITY_TILT_DEG, CURIOSITY_TURN_MS, CURIOSITY_UPRIGHT_MS, curiosityTiltDeg, tiltRects, tonesFor, underRider, wakeClip } from './pet-touch'

// Facet's text in Simplified Chinese here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'zh-CN'
// The mod itself runs apart from this file: its language comes from its settings page.
const ZH = { options: { lang: 'zh-cn' } } as const

const BESIDE = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'BesidePrompt',
  props: { maxColumns: 0, floatRows: 8, floatColumns: 80, isWorking: false },
} as const
const STAGE = 'facet-pet-stage'
const SIZE = stageSize(44, 5.5)

/** Clip names the stage and pet-touch.tsx can ask for, per slot. */
const USED = {
  clawd: ['idle', 'look', 'thinking', 'typing', 'compacting', 'happy', 'happyHeart', 'error', 'sleeping', 'poke', 'hop',
    'tickle', 'dangle', 'flat', 'salute', 'wow', 'gaze', 'angry', 'worry', 'yawn', 'stretch', 'slashPlan', 'slashGoal', 'slashBoost',
    'slashTeam', 'slashBrowser', 'slashCompact', 'slashSchedule', 'slashGrill', 'slashLearnBulb', 'pressed'],
  cat: ['idle', 'look', 'loaf', 'settle', 'wake', 'poke', 'hop', 'tickle', 'dangle', 'flat', 'happy', 'worry', 'salute',
    'wow', 'tilt', 'gaze', 'sleeping', 'slashCompact', 'slashLearnBook', 'pressed'],
}

const SHARD_TIMING = {
  idle: 2400, look: 2000, thinking: 1200, typing: 1600, compacting: 2800, sleeping: 1600, angry: 800,
  happy: 800, happyHeart: 1000, error: 800, worry: 1500, poke: 1600, hop: 1600, tickle: 1600,
  dangle: 800, flat: 100, salute: 900, wow: 1000, gaze: 800, yawn: 1300, stretch: 1100,
  slashPlan: 2600, slashGoal: 2600, slashBoost: 2600, slashTeam: 2800, slashBrowser: 2600,
  slashCompact: 2800, slashSchedule: 2600, slashGrill: 2600, slashLearnBulb: 2600, pressed: 1800,
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function stageFor(extra = {}) {
  return new PetStage({ ...SIZE, busy: false, dozeMs: 10_000_000, initial: null, ...extra })
}

/** Runs the stage idle; Prism's 30% duet roll every 4.6-7.2 s all but surely fires in 300 s. */
function duetCues(stage: PetStage, ms: number) {
  const kinds: string[] = []
  for (let t = 0; t < ms; t += FRAME_MS) {
    const { cues } = stage.step(true, false)
    for (const cue of Object.values(cues)) if (cue) kinds.push(cue.kind)
  }
  return kinds
}

test('a waking cat plays a clip it has; Clawd still stretches', ZH, () => {
  expect(wakeClip('cat')).toBe('wake')
  expect(wakeClip('clawd')).toBe('stretch')
  expect(CLEAN.cat.wake.frames.length).toBeGreaterThan(0)
  expect(CLEAN.clawd.stretch.frames.length).toBeGreaterThan(0)
})

test('a duo stage runs idle duets; a solo stage never does', ZH, () => {
  expect(duetCues(stageFor(), 300_000).some(isStageDuet)).toBe(true)
  expect(duetCues(stageFor({ solo: true }), 300_000).some(isStageDuet)).toBe(false)
})

test("between duets each companion in turn plays Prism's daily clips, a solo Shard as well", ZH, () => {
  const duo = duetCues(stageFor(), 300_000).filter(k => k.startsWith('daily') || k.startsWith('egg'))
  expect(duo.length).toBeGreaterThan(10)
  const solo = duetCues(stageFor({ solo: true }), 300_000)
  expect(solo.length).toBeGreaterThan(10)
  expect(solo.every(k => k.startsWith('daily') || k.startsWith('egg'))).toBe(true)
  // None of them counts as the person's activity, so dozing still comes on time.
  for (const kind of [...duo, ...solo]) expect(isStageTheater(kind)).toBe(true)
  expect(isStageTheater('poke')).toBe(false)
})

test('the daily pick follows the weights, and late at night yawns and stretches come thrice as often', ZH, () => {
  const tally = (hour: number) => {
    const counts: Record<string, number> = {}
    for (let i = 0; i < 1000; i++) {
      const kind = pickDaily('clawd', hour, (i + 0.5) / 1000)
      counts[kind] = (counts[kind] ?? 0) + 1
    }
    return counts
  }
  const day = tally(14)
  const night = tally(1)
  for (const [kind] of DAILY_POOL.clawd) expect(day[kind]).toBeGreaterThan(0)
  expect(day.dailyWave).toBeGreaterThan(day.dailyLook)
  expect(night.dailyYawn / day.dailyYawn).toBeGreaterThan(2)
  expect(night.dailyStretch / day.dailyStretch).toBeGreaterThan(2)
})

test('a solo stage never hits, stacks on or bumps into the hidden cat', ZH, () => {
  const home = homeStage(SIZE)
  const onCat = { x: home.cat.x, y: SIZE.rows - 1 }
  expect(stageFor().hit(onCat)).toBe('cat')
  expect(stageFor({ solo: true }).hit(onCat)).toBe(null)

  // Drop Clawd right over the cat: a duo stage pushes it aside, a solo one leaves it there.
  const solo = stageFor({ solo: true })
  const grabbed = { x: home.clawd.x, y: SIZE.rows - 1 }
  solo.press(grabbed, 0)
  solo.move({ x: home.cat.x, y: grabbed.y - 1.3 }, true, 40)
  solo.release({ x: home.cat.x, y: grabbed.y - 1.3 }, true, 400)
  expect(solo.frame.rider).toBe(null)
  expect(solo.frame.clawd.lift).toBe(0)
  // Over the cat, as near as Clawd's wider body lets him come to the stage's right edge.
  expect(Math.abs(solo.frame.clawd.x - home.cat.x)).toBeLessThan(1.001)
})

test('petMode derives solo unless the lead passes it', ZH, () => {
  const base = { ...SIZE, busy: false, dozeMs: 1, initial: null, clawdBase: 'rest', catBase: 'rest', clawdLead: null, catLead: null, clawdNonce: 0, catNonce: 0 }
  expect(stagePropsOf({ ...base, petMode: 'shard' }).solo).toBe(true)
  expect(stagePropsOf({ ...base, petMode: 'duo' }).solo).toBe(false)
  expect(stagePropsOf({ ...base, petMode: 'shard', solo: false }).solo).toBe(false)
})

test('bubble ink keeps Prism\'s colors on dark and reads on light glass', ZH, () => {
  expect(tonesFor('clawd')).toEqual({ k: '#8fb4e8', r: '#cc4f45', y: '#e8b64a', B: '#5b8fb9', b: '#cfe3ee' })
  expect(tonesFor('cat').k).toBe('#a89fc4')
  const glass = ['#f7f5f0', '#faf6ee']
  for (const palette of ['obsidian', 'warm'])
    for (const id of ['clawd', 'cat']) {
      const light = tonesFor(id, 'light', palette)
      const dark = tonesFor(id, 'dark', palette)
      for (const bg of glass) {
        expect(contrast(light.k, bg)).toBeGreaterThan(4.5)
        expect(contrast(light.r, bg)).toBeGreaterThan(4.5)
        expect(contrast(light.y, bg)).toBeGreaterThan(3)
        expect(contrast(light.k, bg)).toBeGreaterThan(contrast(dark.k, bg))
      }
    }
  expect(tonesFor('clawd', 'dark', 'warm').k).not.toBe(tonesFor('clawd', 'dark', 'obsidian').k)
  expect(contrast(tonesFor('clawd', 'light', 'obsidian').k, glass[0])).toBeGreaterThan(4.5)
})

test('Shard and Mochi cover every clip the stage plays, in bounds and in their own colors', ZH, () => {
  expect(CLEAN_NAMES).toEqual({ clawd: 'Claude蟹', cat: 'Gemini猫' })
  expect(CLEAN_DARK.length).toBe(CLEAN_LIGHT.length)
  // The bundled Mochi art uses Facet's own fur palette.
  for (const color of ['#947fd6', '#735eb5', '#b6a7e6', '#d9cff6'])
    expect(CLEAN_DARK.includes(color)).toBe(false)
  for (const id of ['clawd', 'cat']) {
    for (const name of USED[id]) {
      const clip = CLEAN[id][name]
      expect(clip?.frames.length > 0).toBe(true)
      if (id === 'clawd') expect(clip.ms).toBe(SHARD_TIMING[name])
      const propScene = name.startsWith('slash') || name === 'typing' || name === 'compacting'
      const [left, top, right] = propScene ? [-3, -9, 20] : [-1, -3, 17]
      if (name.startsWith('slash')) expect(clip.frames.length).toBeGreaterThan(1)
      for (let i = 1; i < clip.frames.length; i++) {
        expect(clip.frames[i].rects).not.toEqual(clip.frames[i - 1].rects)
      }
      expect(clip.frames.reduce((sum, f) => sum + f.ms, 0)).toBe(clip.ms)
      for (const frame of clip.frames) {
        expect(frame.rects.length).toBeGreaterThan(5)
        for (const [x, y, w, h, c] of frame.rects) {
          expect(x >= left && x + w <= right && y >= top && y + h <= 12).toBe(true)
          if (id === 'clawd' && !propScene && y < 0) {
            expect(['#d97757', '#bf684c', '#141413'].includes(CLEAN_DARK[c])).toBe(true)
          }
          if (id === 'clawd' && CLEAN_DARK[c] === '#141413') {
            expect(x + w <= 7 || x >= 9).toBe(true)
          }
          if (name === 'dangle') expect(CLEAN_DARK[c]).not.toBe('#14141326')
          expect(c >= 0 && c < CLEAN_DARK.length).toBe(true)
        }
      }
    }
    // Every frame of the idle loop stands on the floor row.
    expect(CLEAN[id].idle.frames.every(f => f.rects.some(([, y, , h]) => y + h === 10))).toBe(true)
  }
  const terracotta = CLEAN_DARK.indexOf('#d97757')
  expect(CLEAN_LIGHT[terracotta]).toBe('#c96342')
  expect(contrast(CLEAN_DARK[terracotta], '#21212d')).toBeGreaterThan(3)
  expect(contrast(CLEAN_LIGHT[terracotta], '#f7f5f0')).toBeGreaterThan(3)
  const idleColors = new Set(CLEAN.clawd.idle.frames[0].rects.map(([, , , , c]) => CLEAN_DARK[c]))
  expect([...idleColors].sort()).toEqual(['#141413', '#14141326', '#d97757'])
  // An approved idle faces front, as Prism's: 14×9 for the body, 2-cell legs and 1×2 eyes eight
  // cells apart, no side in shade.
  const paletteKey = new Map([['#d97757', 'A'], ['#bf684c', 'C'], ['#141413', 'e'], ['#14141326', 'h']])
  const grid = Array.from({ length: 12 }, () => '.'.repeat(18).split(''))
  for (const [x, y, w, h, c] of CLEAN.clawd.idle.frames[0].rects) {
    for (let row = y; row < y + h; row++) {
      for (let col = x; col < x + w; col++) grid[row + 2][col + 1] = paletteKey.get(CLEAN_DARK[c])
    }
  }
  expect(grid.map(row => row.join(''))).toEqual([
    '..................',
    '..AAAAAAAAAAAAAA..',
    '..AAAAAAAAAAAAAA..',
    '..AAAAAAAAAAAAAA..',
    '..AAeAAAAAAAAeAA..',
    'AAAAeAAAAAAAAeAAAA',
    'AAAAAAAAAAAAAAAAAA',
    '..AAAAAAAAAAAAAA..',
    '..AAAAAAAAAAAAAA..',
    '..AAAAAAAAAAAAAA..',
    '...A..A....A..A...',
    '...AhhAhhhhAhhA...',
  ])
  for (const id of ['clawd', 'cat']) {
    const compact = CLEAN[id].slashCompact
    expect(compact.ms).toBe(2800)
    expect(compact.frames.at(-1).ms).toBe(1200)
  }
})

test('the shared sprite library selects the palette for each scheme', ZH, () => {
  expect(libraryFor().clips).toBe(CLEAN)
  expect(libraryFor().palette).toBe(CLEAN_DARK)
  expect(libraryFor('light').palette).toBe(CLEAN_LIGHT)
})

test('Prism\'s spark, note, vein and sweat ride the leads they belong to', ZH, () => {
  expect(leadSymbol('clawd', 'happy')).toBe('spark')
  expect(leadSymbol('cat', 'hop')).toBe('spark')
  expect(leadSymbol('clawd', 'salute')).toBe('spark')
  expect(leadSymbol('clawd', 'tickle')).toBe('note')
  expect(leadSymbol('clawd', 'readAlong')).toBe('note')
  expect(leadSymbol('cat', 'chatGreet')).toBe('heart')
  expect(leadSymbol('clawd', 'angry')).toBe('vein')
  expect(leadSymbol('cat', 'worry')).toBe('sweat')
  expect(leadSymbol('clawd', 'error')).toBe('sweat')
  expect(leadSymbol('clawd', 'lookNod')).toBe(null)
  expect(leadSymbol('cat', 'poke')).toBe(null)
})

test('/facet pets duo draws Mochi and Shard frames from clean-pixels', ZH, async ($, on) => {
  on('store.set', () => ({ value: undefined }))
  await $.command.run({ command: 'facet', args: 'pets duo' })
  const ui = await $.ui.mount(BESIDE)
  const boxes = await ui.findAll({ type: 'Box', in: STAGE })
  const colors = new Set(boxes.map(b => b.props?.backgroundColor).filter(Boolean))
  expect(colors.has('#d97757')).toBe(true) // Shard's terracotta
  expect(colors.has('#9d8ae0')).toBe(true) // Mochi's fur
  const tiles = boxes.filter(b => /^cat-[0-9]+$/.test(b.props?.key ?? ''))
  expect(tiles.length).toBe(CLEAN.cat.idle.frames[0].rects.length)
  await ui.unmount()
})

test('remounting never piles up pet runtimes', ZH, async $ => {
  for (let i = 0; i < MAX_PET_RUNTIMES + 3; i++) {
    const ui = await $.ui.mount(BESIDE)
    await ui.advance(FRAME_MS)
    await ui.unmount()
  }
  expect(petRuntimeCount()).toBeLessThan(MAX_PET_RUNTIMES)
})

// Modified 2026-12-05: Prism's thinking tilt, turned pixel by pixel about its pivot.
test('the thinking tilt turns each pixel about Prism’s pivot, 8 degrees to the left', ZH, () => {
  expect(CURIOSITY_TILT_DEG).toBe(-8)
  // The pivot pixel stays put; a pixel high above it swings left, as Prism's head does.
  const [[px, py]] = tiltRects([[7.5, 9.5, 1, 1, 0]], -9).map(r => r)
  expect(Math.abs(px - 7.5)).toBeLessThan(0.01)
  expect(Math.abs(py - 9.5)).toBeLessThan(0.01)
  const [[tx]] = tiltRects([[8, 0, 1, 1, 0]], -9)
  expect(tx).toBeLessThan(7.6)
  // A 3 by 2 rect becomes six squares; no tilt leaves rects whole.
  expect(tiltRects([[0, 0, 3, 2, 1]], -9).length).toBe(6)
  expect(tiltRects([[0, 0, 3, 2, 1]], 0)).toEqual([[0, 0, 3, 2, 1]])
})

// Modified 2026-12-06: upright first, then the tilt.
test('the separate curiosity reaction eases into the tilt and holds it', ZH, () => {
  expect(curiosityTiltDeg(0)).toBe(0)
  expect(curiosityTiltDeg(CURIOSITY_UPRIGHT_MS)).toBe(0)
  const mid = curiosityTiltDeg(CURIOSITY_UPRIGHT_MS + CURIOSITY_TURN_MS / 2)
  expect(mid).toBeLessThan(0)
  expect(mid).toBeGreaterThan(CURIOSITY_TILT_DEG)
  expect(curiosityTiltDeg(CURIOSITY_UPRIGHT_MS + CURIOSITY_TURN_MS)).toBe(CURIOSITY_TILT_DEG)
  expect(curiosityTiltDeg(60_000)).toBe(CURIOSITY_TILT_DEG)
  // Reduced motion shows the tilt without the turn.
  expect(curiosityTiltDeg(0, true)).toBe(CURIOSITY_TILT_DEG)
})

test('as in Prism, the companion carrying the other idles pressed, its top where the rider stands', ZH, () => {
  for (const id of ['clawd', 'cat'] as const) {
    const clips = CLEAN[id]
    expect(underRider({ clipName: 'idle' }, true, clips).clipName).toBe('pressed')
    expect(underRider({ clipName: 'look' }, true, clips).clipName).toBe('pressed')
    expect(underRider({ clipName: 'idle' }, false, clips).clipName).toBe('idle')
    expect(underRider({ clipName: 'sleeping' }, true, clips).clipName).toBe('sleeping')
    // Lower than standing, on short legs, the feet still on the floor.
    const top = (name: string) => Math.min(...clips[name].frames[0].rects.map(([, y]) => y))
    const bottom = (name: string) => Math.max(...clips[name].frames[0].rects.map(([, y, , h]) => y + h))
    expect(top('pressed')).toBeGreaterThan(top('idle'))
    expect(bottom('pressed')).toBe(bottom('idle'))
  }
  // A library without the pose keeps its idle.
  expect(underRider({ clipName: 'idle' }, true, {}).clipName).toBe('idle')
})

test('Claude蟹 thinks holding still', ZH, () => {
  expect(CLEAN.clawd.thinking.frames).toEqual([{ ms: 1200, rects: CLEAN.clawd.idle.frames[0].rects }])
})
