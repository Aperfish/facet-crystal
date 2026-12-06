// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism pointer interactions, idle duets, Clawd and cat pixel rigs, dual-mascot-rig.js)
// Modified 2026-12-05: capture gestures in one stationary BesidePrompt Client and render pixel
// sprites directly as transparent positioned Boxes without an AbovePrompt backing card.
// Modified 2026-12-05: play Prism's dangle and flat frames on the Client clock.
// Modified 2026-12-05: draw the original expression glyphs above the moving companion.
// Modified 2026-12-05: wake the cat with its own 'wake' clip; derive a solo stage from petMode;
// free the runtimes of unmounted instances; pick bubble ink per color scheme and palette; draw
// Facet's own Shard and Mochi clips, and add spark, note, vein and sweat bubbles.
// Modified 2026-12-06: all modes share Facet's sprite library and runtime props.
// Modified 2026-12-05: Clawd's thinking pose tilts -9 degrees about Prism's pivot, as the
// rig turns it (dual-mascot-rig.js), and the question mark shows only while he thinks.
// Modified 2026-12-06: the hop's lift on a smooth arc for the 60 fps clock.
// Modified 2026-12-06: draw Prism's daily theater and eggs, which count as no one's activity.
// Modified 2026-12-06: the dangle plays from the moment the companion is lifted, not by the clock.
// Modified 2026-12-06: the thinking pose and question mark hold still, while the
// separate curiosity reaction eases into the tilt.
// Modified 2026-12-06: as Prism, the companion carrying the other idles in its pressed pose.
// Modified 2026-12-06: each tile's edges snapped to whole CSS px, so tiles that meet share an
// edge and leave no seam.

import type { ClientModule, RenderElement } from 'claude-code'

import type { Pet, PetId, StageFrame } from '../types'
import { FRAME_MS, isStageTheater, nextTick, PET_IDS, PetStage } from './pets-stage'
import type { CatBubble, StageCue, StageProps } from './pets-stage'
import { PIXEL_CLIPS, PIXEL_PALETTES } from './clean-pixels.js'
import type { CatPixelClip, ClawdPixelClip, PixelClip } from './clean-pixels.js'
import { PET_PROPS } from './pet-props.js'
import { clawdQuestionPixels, PET_VIEW } from './pets.js'

export type PetScheme = 'light' | 'dark'
export type PetPalette = 'obsidian' | 'warm'

const QUESTION_ART = {
  dark: clawdQuestionPixels('dark'),
  light: clawdQuestionPixels('light'),
}

export type PetTouchProps = StageProps & {
  petMode: Pet
  clawdBase: 'rest' | 'thinking' | 'typing' | 'compacting' | 'angry'
  catBase: 'rest' | 'asleep'
  clawdLead: string | null
  catLead: string | null
  clawdNonce: number
  catNonce: number
  clawdMirror?: boolean
  catMirror?: boolean
  activityNonce?: number
  /** The look's resolved scheme; bubble ink and Shard/Mochi colors deepen on 'light'. Default 'dark'. */
  scheme?: PetScheme
  /** The look's palette; tints the bubble ink. Default 'obsidian'. */
  palette?: PetPalette
}

/** The stage's view of the props: solo unless told otherwise when only Clawd is shown. */
export function stagePropsOf(p: PetTouchProps): PetTouchProps {
  return { ...p, solo: p.solo ?? p.petMode === 'shard' }
}

/** The clip each companion wakes with: Clawd stretches, the cat has its own wake. */
export function wakeClip(id: PetId): 'stretch' | 'wake' {
  return id === 'cat' ? 'wake' : 'stretch'
}

type ClipTable = Readonly<Record<string, PixelClip>>
type Library = { clips: { readonly clawd: ClipTable; readonly cat: ClipTable }; palette: readonly string[] }

/** Every pet mode draws the same original clips, with a palette for the resolved scheme. */
export function libraryFor(scheme: PetScheme = 'dark'): Library {
  return { clips: PIXEL_CLIPS, palette: PIXEL_PALETTES[scheme] }
}

/** A sprite pixel in columns and rows: 3 CSS px on the desktop's 8 by 20 px cell, as Prism's PX. */
export const CELL_W = 3 / 8
export const CELL_H = 3 / 20
/**
 * An edge on a whole CSS px (an eighth of a column, a twentieth of a row). A tile's size is the
 * distance between its snapped edges, so two tiles that meet get the very same edge: an edge on
 * a fraction of a pixel (a quarter-pixel step, a size between whole pixels), rounded box by box,
 * opened hairline seams.
 */
const snapCols = (columns: number) => Math.round(columns * 8) / 8
const snapRows = (rows: number) => Math.round(rows * 20) / 20
/** A tile from its edges in columns and rows, snapped. */
function tile(left: number, top: number, right: number, bottom: number) {
  const x0 = snapCols(left)
  const y0 = snapRows(top)
  return { left: x0, top: y0, width: snapCols(right) - x0, height: snapRows(bottom) - y0 }
}

/** The curiosity tilt is 8 degrees left about the stage pivot at (8, 10). */
export const CURIOSITY_TILT_DEG = -8
/** How long curiosity holds upright and how long it takes to tilt. */
export const CURIOSITY_UPRIGHT_MS = 600
export const CURIOSITY_TURN_MS = 250

/**
 * Curiosity eases from upright to the held tilt. Reduced motion shows the final angle.
 */
export function curiosityTiltDeg(elapsed: number, motionReduced = false): number {
  if (motionReduced) return CURIOSITY_TILT_DEG
  const t = Math.min(1, Math.max(0, (elapsed - CURIOSITY_UPRIGHT_MS) / CURIOSITY_TURN_MS))
  return t === 0 ? 0 : CURIOSITY_TILT_DEG * t * t * (3 - 2 * t)
}

/** Whether to animate the separate curiosity reaction. */
function isCuriosityTilt(id: PetId, pose: { clipName: string; mirror: boolean }): boolean {
  return id === 'clawd' && pose.clipName === 'tilt' && !pose.mirror
}
const PIVOT = { x: 8, y: 10 }

/**
 * A sprite's rects turned by `deg` about Prism's pivot, as one-pixel squares at the turned
 * centres. A cell draws in whole boxes and never turns, so each grid pixel moves instead,
 * a touch oversized so the turned body shows no seams.
 */
export function tiltRects(
  rects: readonly (readonly [number, number, number, number, number])[],
  deg: number,
): [number, number, number, number, number][] {
  if (deg === 0) return rects.map(r => [...r] as [number, number, number, number, number])
  const a = (deg * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const out: [number, number, number, number, number][] = []
  for (const [rx, ry, rw, rh, c] of rects) {
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        const dx = x + 0.5 - PIVOT.x
        const dy = y + 0.5 - PIVOT.y
        out.push([PIVOT.x + dx * cos - dy * sin - 0.5, PIVOT.y + dx * sin + dy * cos - 0.5, 1, 1, c])
      }
    }
  }

  return out
}
const LOOK_AT_MS = 25_000
const CAT_AWAKE_MS = 20_000
const CLAWD_YAWN_MS = 1300
const CAT_SETTLE_MS = 2000

const LEAD_MS: Record<string, number> = {
  happy: 2000,
  error: 1500,
  toolError: 950,
  worry: 1500,
  salute: 900,
  wow: 950,
  gaze: 850,
  tilt: 1100,
  typeWrite: 1200,
  codeCopied: 850,
  yawn: 1300,
  stretch: 1100,
  poke: 1100,
  hop: 700,
  tickle: 950,
  wake: 1100,
  settle: 2000,
  feedDonut: 2200,
  feedCoffee: 2200,
  land: 260,
  stack: 950,
  chatGreet: 2400,
  lookNod: 2000,
  readAlong: 1600,
  catRub: 1600,
  slashPlan: 2600,
  slashGoal: 2600,
  slashBoost: 2600,
  slashTeam: 2800,
  slashBrowser: 2600,
  slashCompact: 2800,
  slashSchedule: 2600,
  slashGrill: 2600,
  slashLearnBulb: 2600,
  slashLearnBook: 2600,
  dailyStretch: 1100,
  dailyYawn: 1300,
  dailyWave: 1500,
  dailySpin: 1600,
  dailySnack: 2200,
  dailyLook: 2000,
  dailyGaze: 1600,
  dailyTilt: 1100,
  eggFire: 2600,
  eggCheer: 2800,
}

const STAGE_ART: Record<string, { clawd: ClawdPixelClip; cat: CatPixelClip }> = {
  happy: { clawd: 'happyHeart', cat: 'happy' },
  error: { clawd: 'error', cat: 'worry' },
  toolError: { clawd: 'wow', cat: 'idle' },
  typeWrite: { clawd: 'typing', cat: 'idle' },
  codeCopied: { clawd: 'typing', cat: 'idle' },
  tilt: { clawd: 'tilt', cat: 'tilt' },
  feedDonut: { clawd: 'poke', cat: 'poke' },
  feedCoffee: { clawd: 'poke', cat: 'poke' },
  stack: { clawd: 'poke', cat: 'poke' },
  chatGreet: { clawd: 'look', cat: 'look' },
  lookNod: { clawd: 'look', cat: 'look' },
  readAlong: { clawd: 'look', cat: 'look' },
  catRub: { clawd: 'look', cat: 'look' },
  dailyStretch: { clawd: 'stretch', cat: 'wake' },
  dailyYawn: { clawd: 'yawn', cat: 'wake' },
  dailyWave: { clawd: 'salute', cat: 'salute' },
  dailySpin: { clawd: 'hop', cat: 'hop' },
  dailySnack: { clawd: 'poke', cat: 'poke' },
  dailyLook: { clawd: 'look', cat: 'look' },
  dailyGaze: { clawd: 'gaze', cat: 'gaze' },
  dailyTilt: { clawd: 'tilt', cat: 'tilt' },
  eggFire: { clawd: 'slashGoal', cat: 'happy' },
  eggCheer: { clawd: 'slashTeam', cat: 'salute' },
}

type ActiveLead = { kind: string; startedAt: number; ms: number; mirror: boolean }

export type BubbleKind = CatBubble | 'sleep' | 'spark' | 'note' | 'vein' | 'sweat'
/** A glyph pixel's tone: k ink, r red, y gold, B water, b water light. */
type Tone = 'k' | 'r' | 'y' | 'B' | 'b'
type Glyph = { x: number; y: number; width: number; height: number; pixels: readonly [number, number, Tone][] }
export type Tones = Record<Tone, string>

function glyph(x: number, y: number, rows: readonly string[]): Glyph {
  const pixels: [number, number, Tone][] = []
  rows.forEach((row, dy) => [...row].forEach((pixel, dx) => {
    if (pixel !== '.') pixels.push([dx, dy, pixel as Tone])
  }))
  return { x, y, width: rows[0]!.length, height: rows.length, pixels }
}

const INK: Record<PetScheme, Record<PetPalette, Record<PetId, string>>> = {
  dark: { obsidian: { clawd: '#8fb4e8', cat: '#a89fc4' }, warm: { clawd: '#b3a898', cat: '#b4a9d6' } },
  light: { obsidian: { clawd: '#2f5597', cat: '#5b4b9a' }, warm: { clawd: '#5c4a3a', cat: '#5e4a8e' } },
}
const ACCENTS: Record<PetScheme, Omit<Tones, 'k'>> = {
  dark: { r: '#cc4f45', y: '#e8b64a', B: '#5b8fb9', b: '#cfe3ee' },
  light: { r: '#b8322a', y: '#a26f0c', B: '#2f6ea3', b: '#8dbfe4' },
}

/** Bubble colors for one companion: deeper on light schemes, warmer ink on the warm palette. */
export function tonesFor(id: PetId, scheme: PetScheme = 'dark', palette: PetPalette = 'obsidian'): Tones {
  return { k: INK[scheme][palette][id], ...ACCENTS[scheme] }
}

// Original runtime glyphs in sprite coordinates.
const HEART = glyph(5, -7, ['.rr.rr.', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'])
const BANG = glyph(6, -8, ['.rr.', '.rr.', '..r.', '....', '..r.'])
const QUESTION = glyph(5, -9, ['.kkk.', 'k...k', '...kk', '..kk.', '.....', '..kk.'])
const Z1 = glyph(10, -6, ['kkkkk', '...k.', '..k..', '.k...', 'kkkkk'])
const Z2 = glyph(12, -9, ['kkkk', '..k.', '.k..', 'kkkk'])
const SPARK = glyph(5, -8, ['...y...', '..yy...', '.yyyyy.', '...yy..', '...y...'])
const VEIN = glyph(5, -7, ['r...r', '.r.r.', '.....', '.r.r.', 'r...r'])
const NOTE = glyph(5, -8, ['..kk.', '..k.k', '..k.k', '.kk..', 'kk...'])
const SWEAT = glyph(13, -4, ['.B..', '.BB.', 'BbBB', '.BB.'])
const DOZE = [
  { ...Z2, x: 12, y: -3 },
  { ...Z1, x: 13, y: -7 },
  glyph(14, -12, ['kkkkkk', '....k.', '...k..', '..k...', '.k....', 'kkkkkk']),
] as const

const SYMBOL_GLYPHS: Record<Exclude<BubbleKind, 'sleep'>, Glyph> = {
  heart: HEART, bang: BANG, question: QUESTION, spark: SPARK, note: NOTE, vein: VEIN, sweat: SWEAT,
}

/** The symbol Prism raises with a lead, where it fits this companion. */
export function leadSymbol(id: PetId, kind: string): Exclude<BubbleKind, 'sleep'> | null {
  switch (kind) {
    case 'happy': case 'hop': case 'salute': return 'spark'
    case 'worry': case 'error': return 'sweat'
    case 'angry': return 'vein'
    case 'tickle': return 'note'
    case 'readAlong': return id === 'clawd' ? 'note' : null
    case 'chatGreet': return id === 'clawd' ? 'note' : 'heart'
    case 'happyHeart': case 'poke': return id === 'clawd' ? 'heart' : null
    case 'wow': return id === 'clawd' ? 'bang' : null
    case 'dailyWave': case 'dailySpin': case 'eggFire': case 'eggCheer': return 'spark'
    case 'dailySnack': return id === 'cat' ? 'heart' : 'note'
    case 'dailyTilt': return id === 'cat' ? 'question' : null
    default: return null
  }
}

function bubbleFor(
  id: PetId, pose: string, base: string, active: ActiveLead | null, stage: PetStage, now: number, reduced: boolean,
): { kind: BubbleKind; glyph: Glyph } | null {
  const current = active && now - active.startedAt < active.ms ? active.kind : null
  const symbol = (kind: Exclude<BubbleKind, 'sleep'>) => ({ kind, glyph: SYMBOL_GLYPHS[kind] })
  if (id === 'cat') {
    const gesture = stage.catBubble()
    if (gesture !== null) return symbol(gesture)
    const lead = current !== null ? leadSymbol(id, current) : null
    if (lead !== null) return symbol(lead)
    if (base !== 'asleep' || (pose !== 'loaf' && pose !== 'sleeping')) return null
    return { kind: 'sleep', glyph: reduced || Math.floor(now / 400) % 2 === 0 ? Z1 : Z2 }
  }

  if (current === 'toolError') return symbol('bang')
  const lead = current !== null ? leadSymbol(id, current) : null
  if (lead !== null) return symbol(lead)
  if (base === 'angry') return symbol('vein')
  if (pose !== 'sleeping') return null
  // Prism's doze cycle raises three Zs for 400 ms each, then rests for 600 ms.
  const frame = reduced ? DOZE[1] : DOZE[Math.floor((now % 1800) / 400)]
  return frame ? { kind: 'sleep', glyph: frame } : null
}

function frameAt(clip: PixelClip, elapsedMs: number): number {
  if (clip.frames.length <= 1) return 0
  let t = ((elapsedMs % clip.ms) + clip.ms) % clip.ms
  for (let i = 0; i < clip.frames.length; i++) {
    const f = clip.frames[i]
    if (f !== undefined && t < f.ms) return i
    t -= f?.ms ?? 0
  }
  return clip.frames.length - 1
}

/**
 * The hop's lift in thirds of a sprite pixel: Prism's 0, 2, 4, 2, 0 steps over the middle of the
 * lead, drawn as the arc they stood for, a sixth of a pixel at a time so 60 fps shows the rise.
 */
export function hopLiftPx(elapsedMs: number, totalMs: number): number {
  const p = elapsedMs / Math.max(1, totalMs)
  if (p <= 0.29 || p >= 0.71) return 0
  return Math.round(4 * Math.sin((Math.PI * (p - 0.29)) / 0.42) * 2) / 2
}

/**
 * Prism's stack: the companion with the other standing on it idles pressed down (Prism's squash
 * under a rider) instead of its idle or look. Libraries without a pressed clip keep the idle.
 */
export function underRider<P extends { clipName: string }>(pose: P, carrying: boolean, clips: Record<string, unknown>): P {
  if (!carrying || clips.pressed === undefined) return pose
  return pose.clipName === 'idle' || pose.clipName === 'look' ? { ...pose, clipName: 'pressed' } : pose
}

function wakeLead(id: PetId, now: number): ActiveLead {
  const kind = wakeClip(id)
  return { kind, startedAt: now, ms: LEAD_MS[kind] ?? 1100, mirror: false }
}

function resolveActorPose(
  id: PetId,
  base: string,
  active: ActiveLead | null,
  now: number,
  lastActivityAt: number,
  dozing: boolean,
  dozeStartedAt: number,
  catAwakeUntil: number,
  dozeMs: number,
  moving: boolean,
  dangleElapsed: number,
  motionReduced: boolean,
  clips: Library['clips'] = PIXEL_CLIPS,
): { clipName: string; clipElapsed: number; propKey: string; liftPx: number; mirror: boolean } {
  if (moving) {
    return { clipName: 'dangle', clipElapsed: dangleElapsed, propKey: '', liftPx: 0, mirror: false }
  }
  if (active !== null && now - active.startedAt < active.ms) {
    const elapsed = now - active.startedAt
    if (active.kind === 'land') {
      const clipName = elapsed < (clips[id].flat?.ms ?? 100) ? 'flat' : 'idle'
      return { clipName, clipElapsed: elapsed, propKey: '', liftPx: 0, mirror: false }
    }
    const mapped = STAGE_ART[active.kind]?.[id] ?? active.kind
    const liftPx =
      active.kind === 'hop' || active.kind === 'happy' || active.kind === 'slashBoost' || active.kind === 'dailySpin'
        ? hopLiftPx(elapsed, active.ms)
        : active.kind === 'codeCopied' && elapsed < 180
          ? -1
          : 0
    let propKey = ''
    if (active.kind === 'feedDonut' || active.kind === 'dailySnack') {
      propKey = elapsed < active.ms * 0.29 ? 'donut0' : elapsed < active.ms * 0.5 ? 'donut1' : ''
    } else if (active.kind === 'feedCoffee') {
      propKey = elapsed % 600 < 300 ? 'coffee0' : 'coffee1'
    } else if (active.kind === 'readAlong') {
      propKey = 'book'
    }
    const mirror = active.mirror && (active.kind === 'lookNod' || active.kind === 'catRub' || active.kind === 'slashCompact')
    return { clipName: mapped, clipElapsed: elapsed, propKey, liftPx, mirror }
  }

  const idleElapsed = Math.max(0, now - lastActivityAt)
  if (id === 'clawd') {
    if (base !== 'rest') {
      return { clipName: base, clipElapsed: now, propKey: '', liftPx: 0, mirror: false }
    }
    if (dozing) {
      return { clipName: 'sleeping', clipElapsed: Math.max(0, now - dozeStartedAt), propKey: '', liftPx: 0, mirror: false }
    }
    if (!motionReduced && dozeMs > CLAWD_YAWN_MS && idleElapsed >= dozeMs - CLAWD_YAWN_MS) {
      return { clipName: 'yawn', clipElapsed: idleElapsed - (dozeMs - CLAWD_YAWN_MS), propKey: '', liftPx: 0, mirror: false }
    }
    const lookEnd = LOOK_AT_MS + (clips.clawd.look?.ms ?? 0)
    if (idleElapsed >= LOOK_AT_MS && idleElapsed < lookEnd) {
      return { clipName: 'look', clipElapsed: idleElapsed - LOOK_AT_MS, propKey: '', liftPx: 0, mirror: false }
    }
    return { clipName: 'idle', clipElapsed: idleElapsed, propKey: '', liftPx: 0, mirror: false }
  }

  // Cat: curls up while Clawd works (unless recently tapped/fed), otherwise stays alert until true doze.
  if (base === 'asleep') {
    if (now < catAwakeUntil) {
      return { clipName: 'idle', clipElapsed: now, propKey: '', liftPx: 0, mirror: false }
    }
    return { clipName: 'loaf', clipElapsed: now, propKey: '', liftPx: 0, mirror: false }
  }
  if (dozing) {
    return { clipName: 'sleeping', clipElapsed: Math.max(0, now - dozeStartedAt), propKey: '', liftPx: 0, mirror: false }
  }
  if (!motionReduced && dozeMs > CAT_SETTLE_MS && idleElapsed >= dozeMs - CAT_SETTLE_MS) {
    return { clipName: 'settle', clipElapsed: idleElapsed - (dozeMs - CAT_SETTLE_MS), propKey: '', liftPx: 0, mirror: false }
  }
  const lookEnd = LOOK_AT_MS + (clips.cat.look?.ms ?? 0)
  if (idleElapsed >= LOOK_AT_MS && idleElapsed < lookEnd) {
    return { clipName: 'look', clipElapsed: idleElapsed - LOOK_AT_MS, propKey: '', liftPx: 0, mirror: false }
  }
  return { clipName: 'idle', clipElapsed: idleElapsed, propKey: '', liftPx: 0, mirror: false }
}

type LocalRuntime = {
  stage: PetStage
  now: number
  latest: PetTouchProps
  lastActivityAt: number
  dozing: boolean
  dozeStartedAt: number
  catAwakeUntil: number
  lastPointerActAt: number
  lastActivityNonce: number
  wasFocused: boolean
  lastBase: Record<PetId, string>
  lastNonce: Record<PetId, number>
  leads: Record<PetId, ActiveLead | null>
  /** When each companion was lifted (dragged or thrown), so its dangle starts at its first frame. */
  danglingSince: Record<PetId, number | null>
  /** When each companion's curiosity reaction began. */
  tiltingSince: Record<PetId, number | null>
  lastPaintKey: string
  /** Host time of the last tick or render: an unmounted instance stops touching it. */
  seenAt: number
  syncProps: (p: PetTouchProps, now: number) => void
  paint: (frame: StageFrame, now: number, props: PetTouchProps) => { key: string }
}

type ClientState = { id: number; tick: number }

let nextInstanceId = 1
const runtimes = new Map<number, LocalRuntime>()
/** No surface hook reports an unmount, so drop runtimes whose clock stopped, and cap the rest. */
export const MAX_PET_RUNTIMES = 4
const STALE_RUNTIME_MS = 5000

function pruneRuntimes(time: number) {
  for (const [key, runtime] of runtimes) {
    if (time - runtime.seenAt > STALE_RUNTIME_MS) runtimes.delete(key)
  }
  while (runtimes.size >= MAX_PET_RUNTIMES) {
    const oldest = runtimes.keys().next().value
    if (oldest === undefined) break
    runtimes.delete(oldest)
  }
}

/** How many instance runtimes are held (for tests). */
export function petRuntimeCount(): number {
  return runtimes.size
}

const PetTouch: ClientModule<PetTouchProps, ClientState> = (props, surface) => {
  const { Box } = surface.elements

  let rt = surface.state !== undefined ? runtimes.get(surface.state.id) : undefined

  if (rt === undefined) {
    pruneRuntimes(Date.now())
    const id = nextInstanceId++
    const stage = new PetStage(stagePropsOf(props))
    const leads: Record<PetId, ActiveLead | null> = { cat: null, clawd: null }
    const lastBase: Record<PetId, string> = { cat: props.catBase, clawd: props.clawdBase }
    const lastNonce: Record<PetId, number> = { cat: -1, clawd: -1 }

    const runtime: LocalRuntime = {
      stage,
      now: 0,
      latest: props,
      lastActivityAt: 0,
      dozing: false,
      dozeStartedAt: 0,
      catAwakeUntil: 0,
      lastPointerActAt: -1000,
      lastActivityNonce: props.activityNonce ?? -1,
      wasFocused: surface.isWindowFocused,
      lastBase,
      lastNonce,
      leads,
      danglingSince: { cat: null, clawd: null },
      tiltingSince: { cat: null, clawd: null },
      lastPaintKey: '',
      seenAt: Date.now(),
      syncProps: () => undefined,
      paint: () => ({ key: '' }),
    }

    const markActivity = (now: number, wakeWithStretch = true, p = runtime.latest) => {
      runtime.lastActivityAt = now
      if (!runtime.dozing) return
      runtime.dozing = false
      if (wakeWithStretch && !surface.isMotionReduced) {
        if (p.clawdBase === 'rest') leads.clawd = wakeLead('clawd', now)
        if (p.catBase === 'rest') leads.cat = wakeLead('cat', now)
      }
    }

    const syncProps = (p: PetTouchProps, now: number) => {
      runtime.latest = p
      stage.configure(stagePropsOf(p))
      const baseChanged = p.clawdBase !== lastBase.clawd || p.catBase !== lastBase.cat
      if (p.clawdBase !== lastBase.clawd) lastBase.clawd = p.clawdBase
      if (p.catBase !== lastBase.cat) lastBase.cat = p.catBase
      if (baseChanged || p.busy || p.clawdBase !== 'rest' || p.catBase !== 'rest') {
        markActivity(now, false, p)
      }

      const wasDozing = runtime.dozing
      let clawdCued = false
      let catCued = false
      if (p.clawdNonce !== lastNonce.clawd) {
        lastNonce.clawd = p.clawdNonce
        if (p.clawdLead !== null) {
          clawdCued = true
          const cur = leads.clawd
          if (!(cur !== null && cur.kind === p.clawdLead && now - cur.startedAt <= 250)) {
            leads.clawd = { kind: p.clawdLead, startedAt: now, ms: LEAD_MS[p.clawdLead] ?? 1100, mirror: p.clawdMirror === true }
          }
          markActivity(now, false, p)
        }
      }
      if (p.catNonce !== lastNonce.cat) {
        lastNonce.cat = p.catNonce
        if (p.catLead !== null) {
          catCued = true
          const cur = leads.cat
          if (!(cur !== null && cur.kind === p.catLead && now - cur.startedAt <= 250)) {
            leads.cat = { kind: p.catLead, startedAt: now, ms: LEAD_MS[p.catLead] ?? 1100, mirror: p.catMirror === true }
          }
          markActivity(now, false, p)
        }
      }
      if (p.activityNonce !== undefined && p.activityNonce !== runtime.lastActivityNonce) {
        runtime.lastActivityNonce = p.activityNonce
        runtime.lastActivityAt = now
        if (wasDozing) {
          runtime.dozing = false
          if (!surface.isMotionReduced) {
            if (!clawdCued && p.clawdBase === 'rest') leads.clawd = wakeLead('clawd', now)
            if (!catCued && p.catBase === 'rest') leads.cat = wakeLead('cat', now)
          }
        }
      }
    }

    const computeKey = (frame: StageFrame, now: number, p: PetTouchProps) => {
      const lib = libraryFor(p.scheme)
      const parts: string[] = [p.petMode, p.scheme ?? '', p.palette ?? '']
      for (const petId of PET_IDS) {
        if (p.petMode === 'shard' && petId === 'cat') continue
        const pet = frame[petId]
        const base = petId === 'cat' ? p.catBase : p.clawdBase
        runtime.danglingSince[petId] = pet.moving ? (runtime.danglingSince[petId] ?? now) : null
        const pose = underRider(resolveActorPose(
          petId, base, leads[petId], now, runtime.lastActivityAt,
          runtime.dozing, runtime.dozeStartedAt, runtime.catAwakeUntil, p.dozeMs,
          pet.moving, now - (runtime.danglingSince[petId] ?? now), surface.isMotionReduced,
          lib.clips,
        ), frame.rider !== null && frame.rider !== petId, lib.clips[petId])
        const clip = lib.clips[petId][pose.clipName] ?? lib.clips[petId].idle!
        const fi = surface.isMotionReduced ? 0 : frameAt(clip, pose.clipElapsed)
        const bubble = bubbleFor(petId, pose.clipName, base, leads[petId], stage, now, surface.isMotionReduced)
        const reacting = isCuriosityTilt(petId, pose)
        runtime.tiltingSince[petId] = reacting ? (runtime.tiltingSince[petId] ?? now) : null
        // The tilt in the key, so each step of the turn paints.
        const tilt = reacting ? curiosityTiltDeg(now - runtime.tiltingSince[petId]!, surface.isMotionReduced).toFixed(1) : ''
        parts.push(`${petId}:${pet.x.toFixed(2)},${pet.lift.toFixed(2)}:${pose.clipName}:${fi}:${pose.propKey}:${pose.liftPx}:${pose.mirror ? 1 : 0}:${bubble?.kind ?? ''}:${bubble?.glyph.y ?? ''}:${tilt}`)
      }
      return parts.join('|')
    }

    runtime.syncProps = syncProps
    runtime.paint = (f, now, p) => ({ key: computeKey(f, now, p) })
    rt = runtime
    runtimes.set(id, runtime)
    /** False once a newer runtime took this instance over: then this one's clock stops. */
    const holdsInstance = () => {
      if (runtimes.get(id) === runtime) return true
      if (surface.state !== undefined && surface.state.id !== id) return false
      // Pruned while alive (a stalled clock): a running clock proves it, so take the slot back.
      runtimes.set(id, runtime)
      return true
    }
    syncProps(props, 0)
    runtime.lastPaintKey = runtime.paint(stage.frame, 0, props).key
    surface.setState({ id, tick: 0 })

    surface.onPointer(event => {
      if (!holdsInstance()) return
      runtime.seenAt = Date.now()
      const p = runtime.latest
      syncProps(p, runtime.now)
      const point = event.fine ?? { x: event.x + 0.5, y: event.y + 0.5 }
      const time = Date.now()
      if (event.type === 'move') {
        if (runtime.dozing || runtime.now - runtime.lastPointerActAt >= 1000) {
          runtime.lastPointerActAt = runtime.now
          markActivity(runtime.now, true, p)
        }
        stage.move(point, surface.isMotionReduced, time)
      } else {
        runtime.lastPointerActAt = runtime.now
        markActivity(runtime.now, true, p)
        if (event.type === 'down') {
          if (p.petMode === 'shard' && stage.hit(point) !== 'clawd') return
          if (stage.hit(point) === 'cat') runtime.catAwakeUntil = runtime.now + CAT_AWAKE_MS
          if (event.button === 'right' || (event.button === 'left' && event.shift)) stage.feed(point, 'feedDonut')
          else if (event.button === 'left' && event.alt) stage.feed(point, 'feedCoffee')
          else if (event.button === 'left') stage.press(point, time)
        } else if (event.type === 'up') {
          if (event.button === 'left') stage.release(point, surface.isMotionReduced, time)
        }
      }
      const nextKey = runtime.paint(stage.frame, runtime.now, p).key
      if (nextKey !== runtime.lastPaintKey) {
        runtime.lastPaintKey = nextKey
        surface.setState({ id, tick: (surface.state?.tick ?? 0) + 1 })
      }
    })

    const stopClock = surface.every(FRAME_MS, () => {
      if (!holdsInstance()) {
        stopClock()
        return
      }
      runtime.seenAt = Date.now()
      const p = runtime.latest
      runtime.now = nextTick(runtime.now)
      syncProps(p, runtime.now)
      if (!runtime.wasFocused && surface.isWindowFocused) {
        markActivity(runtime.now, true, p)
      }
      runtime.wasFocused = surface.isWindowFocused

      const { frame, cues } = stage.step(surface.isWindowFocused, surface.isMotionReduced)
      for (const petId of PET_IDS) {
        const cue = cues[petId]
        if (!cue) continue
        if (cue.kind === 'resumeIdle') {
          runtime.leads[petId] = null
        } else {
          runtime.leads[petId] = {
            kind: cue.kind,
            startedAt: runtime.now,
            ms: LEAD_MS[cue.kind] ?? 1100,
            mirror: cue.mirror,
          }
          if (!isStageTheater(cue.kind)) {
            markActivity(runtime.now, false, p)
          }
          if (cue.kind === 'poke' && petId === 'cat' && p.catBase === 'asleep') {
            runtime.catAwakeUntil = runtime.now + CAT_AWAKE_MS
          }
        }
      }

      const canDoze =
        !p.busy &&
        p.clawdBase === 'rest' &&
        p.catBase === 'rest' &&
        !stage.frame.clawd.moving &&
        !stage.frame.cat.moving &&
        stage.frame.rider === null
      if (!canDoze) {
        markActivity(runtime.now, false, p)
      } else if (!runtime.dozing && runtime.now - runtime.lastActivityAt >= p.dozeMs) {
        runtime.dozing = true
        runtime.dozeStartedAt = runtime.now
      }

      // The impact pose has already started locally; keep idle duets local so they never replay on remount.
      const postCue = (cue: StageCue | undefined) =>
        cue && cue.kind !== 'land' && cue.kind !== 'resumeIdle' && !isStageTheater(cue.kind) ? cue : null
      const cat = postCue(cues.cat)
      const clawd = postCue(cues.clawd)
      if (frame || cat || clawd) surface.post({ type: 'stage', frame, cues: { cat, clawd } })
      const nextKey = runtime.paint(stage.frame, runtime.now, p).key
      if (nextKey !== runtime.lastPaintKey) {
        runtime.lastPaintKey = nextKey
        surface.setState({ id, tick: (surface.state?.tick ?? 0) + 1 })
      }
    })
  } else {
    rt.seenAt = Date.now()
    rt.syncProps(props, rt.now)
  }

  const frame = rt.stage.frame
  const lib = libraryFor(props.scheme)
  const children: RenderElement[] = []
  const order: readonly PetId[] = frame.rider === 'cat' ? ['clawd', 'cat'] : PET_IDS

  for (const id of order) {
    if (props.petMode === 'shard' && id === 'cat') continue
    const pet = frame[id]
    const originX = pet.x - 8 * CELL_W
    const originY = frame.rows - pet.lift - 10 * CELL_H

    const base = id === 'cat' ? props.catBase : props.clawdBase
    const pose = underRider(resolveActorPose(
      id, base, rt.leads[id], rt.now, rt.lastActivityAt,
      rt.dozing, rt.dozeStartedAt, rt.catAwakeUntil, props.dozeMs,
      pet.moving, rt.now - (rt.danglingSince[id] ?? rt.now), surface.isMotionReduced,
      lib.clips,
    ), frame.rider !== null && frame.rider !== id, lib.clips[id])
    const clip = lib.clips[id][pose.clipName] ?? lib.clips[id].idle!
    const fi = surface.isMotionReduced ? 0 : frameAt(clip, pose.clipElapsed)
    const sprite = clip.frames[fi] ?? clip.frames[0]
    const yShift = pose.liftPx * (CELL_H / 3)
    if (id === 'clawd' && pose.clipName === 'thinking') {
      const left = originX + PET_VIEW.x * CELL_W
      const top = originY + PET_VIEW.y * CELL_H - yShift
      const at = tile(left, top, left + PET_VIEW.width * CELL_W, top + PET_VIEW.height * CELL_H)
      children.push(
        <Box key="clawd-bubble-question" position="absolute" {...at}>
          {QUESTION_ART[props.scheme ?? 'dark'].map(([x, y, width, height, color], i) => (
            <Box key={`clawd-question-pixel-${i}`} position="absolute"
              left={x * CELL_W / 3} top={y * CELL_H / 3}
              width={width * CELL_W / 3} height={height * CELL_H / 3} backgroundColor={color} />
          ))}
        </Box>,
      )
      continue
    }
    const tiltDeg = isCuriosityTilt(id, pose)
      ? curiosityTiltDeg(rt.now - (rt.tiltingSince[id] ?? rt.now), surface.isMotionReduced)
      : 0
    const tilted = tiltDeg !== 0
    const rects = tilted ? tiltRects(sprite?.rects ?? [], tiltDeg) : (sprite?.rects ?? [])
    const grow = tilted ? 0.12 : 0
    const bubble = bubbleFor(id, pose.clipName, base, rt.leads[id], rt.stage, rt.now, surface.isMotionReduced)
    const tones = tonesFor(id, props.scheme, props.palette)

    for (let i = 0; i < rects.length; i++) {
      const [rx, ry, rw, rh, cidx] = rects[i]!
      const color = lib.palette[cidx]
      if (color === undefined) continue
      const drawX = pose.mirror ? 16 - (rx + rw) : rx
      const at = tile(
        originX + (drawX - grow / 2) * CELL_W,
        originY + (ry - grow / 2) * CELL_H - yShift,
        originX + (drawX + rw + grow / 2) * CELL_W,
        originY + (ry + rh + grow / 2) * CELL_H - yShift,
      )
      children.push(<Box key={`${id}-${i}`} position="absolute" {...at} backgroundColor={color} />)
    }

    const propsExtra = PET_PROPS[pose.propKey] ?? []
    for (let i = 0; i < propsExtra.length; i++) {
      const [px, py, color] = propsExtra[i]!
      const drawX = pose.mirror ? 16 - (px + 1) : px
      const at = tile(
        originX + drawX * CELL_W,
        originY + py * CELL_H - yShift,
        originX + (drawX + 1) * CELL_W,
        originY + (py + 1) * CELL_H - yShift,
      )
      children.push(<Box key={`${id}-prop-${i}`} position="absolute" {...at} backgroundColor={color} />)
    }
    if (bubble) {
      const { glyph: shape, kind } = bubble
      // Keep the sign above raised paws and inside the floating stage.
      const left = Math.max(0, Math.min(originX + shape.x * CELL_W, frame.columns - shape.width * CELL_W))
      const spriteTop = id === 'clawd'
        ? rects.reduce((top, [, y]) => Math.min(top, y - grow / 2), 0)
        : Infinity
      const glyphY = Math.min(shape.y - (pet.moving ? 2 : 0), spriteTop - shape.height - 1)
      const top = Math.max(0, originY + glyphY * CELL_H - yShift)
      const box = tile(left, top, left + shape.width * CELL_W, top + shape.height * CELL_H)
      children.push(
        <Box key={`${id}-bubble-${kind}`} position="absolute" {...box}>
          {shape.pixels.map(([x, y, tone], i) => (
            <Box key={`${id}-bubble-pixel-${i}`} position="absolute"
              {...tile(x * CELL_W, y * CELL_H, (x + 1) * CELL_W, (y + 1) * CELL_H)} backgroundColor={tones[tone]} />
          ))}
        </Box>,
      )
    }
  }

  return (
    <Box position="relative" width={frame.columns} height={frame.rows}>
      {children}
    </Box>
  )
}

export default PetTouch
