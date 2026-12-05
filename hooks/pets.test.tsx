// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism pointer interactions, idle duets, Clawd and cat pixel rigs, dual-mascot-rig.js)
// Modified 2026-12-05: verify the shared and local companion paths without embedding original art.
// Modified 2026-12-05: new tests for the pet stage fixes (cat wake clip, solo stage, runtime
// cleanup, scheme-aware bubble ink), Facet's own Shard and Mochi clips and the extra bubbles.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import { CLEAN_NAMES, PIXEL_CLIPS as CLEAN, PIXEL_PALETTE as CLEAN_DARK, PIXEL_PALETTE_LIGHT as CLEAN_LIGHT } from './clean-pixels.js'
import { FRAME_MS, homeStage, PetStage, stageSize } from './pets-stage'
import { PIXEL_CLIPS as LOCAL_CLIPS, PIXEL_PALETTE as LOCAL_PALETTE } from './local-pet-pixels.js'
import { LOCAL_PRISM_PETS } from './pet-mode.js'
import { leadSymbol, libraryFor, MAX_PET_RUNTIMES, petRuntimeCount, stagePropsOf, THINK_TILT_DEG, tiltRects, tonesFor, wakeClip } from './pet-touch'

const BESIDE = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'BesidePrompt',
  props: { maxColumns: 0, floatRows: 6, floatColumns: 80, isWorking: false },
} as const
const STAGE = 'facet-pet-stage'
const SIZE = stageSize(44, 5.5)

/** Clip names the stage and pet-touch.tsx can ask for, per slot. */
const USED = {
  clawd: ['idle', 'look', 'thinking', 'typing', 'compacting', 'happy', 'happyHeart', 'error', 'sleeping', 'poke', 'hop',
    'tickle', 'dangle', 'flat', 'salute', 'wow', 'gaze', 'angry', 'worry', 'yawn', 'stretch', 'slashCompact'],
  cat: ['idle', 'look', 'loaf', 'settle', 'wake', 'poke', 'hop', 'tickle', 'dangle', 'flat', 'happy', 'worry', 'salute',
    'wow', 'tilt', 'gaze', 'sleeping'],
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

test('a waking cat plays a clip it has; Clawd still stretches', () => {
  expect(wakeClip('cat')).toBe('wake')
  expect(wakeClip('clawd')).toBe('stretch')
  expect(CLEAN.cat.wake.frames.length).toBeGreaterThan(0)
  expect(CLEAN.clawd.stretch.frames.length).toBeGreaterThan(0)
})

test('a duo stage runs idle duets; a solo stage never does', () => {
  expect(duetCues(stageFor(), 300_000).some(k => k !== 'resumeIdle')).toBe(true)
  expect(duetCues(stageFor({ solo: true }), 300_000)).toEqual([])
})

test('a solo stage never hits, stacks on or bumps into the hidden cat', () => {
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
  expect(Math.abs(solo.frame.clawd.x - home.cat.x)).toBeLessThan(1)
})

test('petMode derives solo unless the lead passes it', () => {
  const base = { ...SIZE, busy: false, dozeMs: 1, initial: null, clawdBase: 'rest', catBase: 'rest', clawdLead: null, catLead: null, clawdNonce: 0, catNonce: 0 }
  expect(stagePropsOf({ ...base, petMode: 'clawd' }).solo).toBe(true)
  expect(stagePropsOf({ ...base, petMode: 'prism' }).solo).toBe(false)
  expect(stagePropsOf({ ...base, petMode: 'duo' }).solo).toBe(false)
  expect(stagePropsOf({ ...base, petMode: 'clawd', solo: false }).solo).toBe(false)
})

test('bubble ink keeps Prism\'s colors on dark and reads on light glass', () => {
  expect(tonesFor('clawd')).toEqual({ k: '#9c958c', r: '#cc4f45', y: '#e8b64a', B: '#5b8fb9', b: '#cfe3ee' })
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
  expect(contrast(tonesFor('clawd', 'light', 'obsidian', true).k, glass[0])).toBeGreaterThan(4.5)
})

test('Shard and Mochi cover every clip the stage plays, in bounds and in their own colors', () => {
  expect(CLEAN_NAMES).toEqual({ clawd: 'Shard', cat: 'Mochi' })
  expect(CLEAN_DARK.length).toBe(CLEAN_LIGHT.length)
  // None of Clawd's or Prism's cat body colors.
  for (const color of ['#d97757', '#bf684c', '#947fd6', '#735eb5', '#b6a7e6', '#d9cff6'])
    expect(CLEAN_DARK.includes(color)).toBe(false)
  for (const id of ['clawd', 'cat']) {
    for (const name of USED[id]) {
      const clip = CLEAN[id][name]
      expect(clip?.frames.length > 0).toBe(true)
      expect(clip.frames.reduce((sum, f) => sum + f.ms, 0)).toBe(clip.ms)
      for (const frame of clip.frames) {
        expect(frame.rects.length).toBeGreaterThan(5)
        for (const [x, y, w, h, c] of frame.rects) {
          expect(x >= -1 && x + w <= 17 && y >= -3 && y + h <= 10).toBe(true)
          expect(c >= 0 && c < CLEAN_DARK.length).toBe(true)
        }
      }
    }
    // Every frame of the idle loop stands on the floor row.
    expect(CLEAN[id].idle.frames.every(f => f.rects.some(([, y, , h]) => y + h === 10))).toBe(true)
  }
  // Light-scheme Shard is deeper than dark-scheme Shard.
  const cyan = CLEAN_DARK.indexOf('#5cc6fc')
  expect(luminance(CLEAN_LIGHT[cyan])).toBeLessThan(luminance(CLEAN_DARK[cyan]))
})

test('the original library is used only with local art', () => {
  expect(libraryFor('prism').clips).toBe(LOCAL_PRISM_PETS ? LOCAL_CLIPS : CLEAN)
  expect(libraryFor('clawd').palette).toBe(LOCAL_PRISM_PETS ? LOCAL_PALETTE : CLEAN_DARK)
  expect(libraryFor('duo').clips).toBe(CLEAN)
  expect(libraryFor('duo', 'light').palette).toBe(CLEAN_LIGHT)
})

test('Prism\'s spark, note, vein and sweat ride the leads they belong to', () => {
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

test('/facet pets duo draws Mochi and Shard frames from clean-pixels', async ($, on) => {
  on('store.set', () => ({ value: undefined }))
  await $.command.run({ command: 'facet', args: 'pets duo' })
  const ui = await $.ui.mount(BESIDE)
  const boxes = await ui.findAll({ type: 'Box', in: STAGE })
  const colors = new Set(boxes.map(b => b.props?.backgroundColor).filter(Boolean))
  expect(colors.has('#5cc6fc')).toBe(true) // Shard's cyan facet
  expect(colors.has('#9d8ae0')).toBe(true) // Mochi's fur
  expect(colors.has('#d97757')).toBe(false)
  const tiles = boxes.filter(b => /^cat-[0-9]+$/.test(b.props?.key ?? ''))
  expect(tiles.length).toBe(CLEAN.cat.idle.frames[0].rects.length)
  await ui.unmount()
})

test('remounting never piles up pet runtimes', async $ => {
  for (let i = 0; i < MAX_PET_RUNTIMES + 3; i++) {
    const ui = await $.ui.mount(BESIDE)
    await ui.advance(FRAME_MS)
    await ui.unmount()
  }
  expect(petRuntimeCount()).toBeLessThan(MAX_PET_RUNTIMES)
})

// Modified 2026-12-05: Prism's thinking tilt, turned pixel by pixel about its pivot.
test('the thinking tilt turns each pixel -9 degrees about Prism’s pivot', () => {
  expect(THINK_TILT_DEG).toBe(-9)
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
