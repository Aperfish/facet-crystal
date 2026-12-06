// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism stage physics and duet scripts, dual-mascot-rig.js)
// Modified 2026-12-05: adapt the two-actor stage to Claude Desktop's cell coordinates and frame clock.
// Modified 2026-12-05: keep motion on the Client clock and persist only settled positions.
// Modified 2026-12-05: time the cat's pointer expressions independently of software turns.
// Modified 2026-12-05: a solo stage (one companion shown) runs no duets, stacks and nudges
// nothing onto the hidden partner, and never hits it.
// Modified 2026-12-06: the frame clock at 60 fps.
// Modified 2026-12-06: a stage up to 12 rows tall, so the companions can be carried higher.
// Modified 2026-12-06: Prism's daily theater: when no duet plays, one companion in turn plays a
// weighted pick of its daily clips (yawns and stretches thrice as likely late at night), or now and
// then an egg; a solo stage plays them too.

import type { PetId, StageDaily, StageDuet, StageLead, StageSize, StagePet, StageFrame } from '../types'

export type StageAction = StageLead | 'resumeIdle'

export type CatBubble = 'heart' | 'bang' | 'question'

/** A cue the stage raises: an action, or a clip of its own theater, which stays on the surface. */
export type StageCue = { kind: StageAction | StageDaily; idleMs: number | null; mirror: boolean }
/** A cue the surface posts to the session: never a theater clip. */
export type PostedCue = StageCue & { kind: StageAction }

export type StageProps = StageSize & {
  busy: boolean
  dozeMs: number
  initial: StageFrame | null
  /** Only Clawd's slot is drawn: no duets, no stacking on or bumping into the hidden cat. */
  solo?: boolean
}
type Point = { x: number; y: number }
type Motion = { vx: number; vy: number; bounces: number }
type Grip = {
  id: PetId
  origin: Point
  position: StagePet
  previous: Point
  lastMove: number
  vx: number
  vy: number
  downAt: number
  dragged: boolean
  petted: boolean
}
type Duet = { kind: StageDuet; start: number; catFrom: number; catTo: number; greeted: boolean; replied: boolean }

export const PET_IDS = ['cat', 'clawd'] as const
export const PET_COLS = { cat: 6, clawd: 7.5 }
/** The stage's height in rows, least and most: the most is how high a companion can be carried. */
export const STAGE_MIN_ROWS = 3.5
export const STAGE_MAX_ROWS = 12
/**
 * One frame of the companions' clock: 16 ms, a whole number the surface's frame clock keeps
 * exactly (16.67 would round up to 17 and fall behind a 60 Hz display), so every display frame
 * at 60 fps gets a step. The physics counts in seconds, so speeds hold.
 */
export const FRAME_MS = 16

/** The clock one frame on. */
export function nextTick(now: number): number {
  return now + FRAME_MS
}
const PET_GAP = 1.875
const HIT_ROWS = 2.5
const PERCH = 1.25
const DX_PX = 8
const DY_PX = 20
const HOLD_MS = 360
const TICKLE_MS = 450

const other = (id: PetId): PetId => id === 'cat' ? 'clawd' : 'cat'
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const copyFrame = (frame: StageFrame): StageFrame => ({ ...frame, cat: { ...frame.cat }, clawd: { ...frame.clawd } })
const maxLift = (size: StageSize) => Math.max(0, size.rows - 3.25)
const petX = (id: PetId, x: number, columns: number) => clamp(x, PET_COLS[id] / 2, columns - PET_COLS[id] / 2)

export function stageSize(columns: number, rows: number): StageSize {
  return { columns: clamp(columns, 16, 44), rows: clamp(rows, STAGE_MIN_ROWS, STAGE_MAX_ROWS) }
}

export function homeStage({ columns, rows }: StageSize): StageFrame {
  return {
    columns, rows, rider: null,
    clawd: { x: columns - PET_COLS.cat - PET_GAP - PET_COLS.clawd / 2, lift: 0, moving: false },
    cat: { x: columns - PET_COLS.cat / 2, lift: 0, moving: false },
  }
}

function fits(frame: StageFrame, { columns, rows }: StageSize) {
  return frame.columns === columns && frame.rows === rows
}

/** One surface instance owns coordinates, pointer capture and the stage clock. */
export class PetStage {
  props: StageProps
  frame: StageFrame
  private now = 0
  private lastActivity = 0
  private showAt = 6000
  private grip: Grip | null = null
  private flight: Partial<Record<PetId, Motion>> = {}
  private duet: Duet | null = null
  private dirty = false
  private catExpression: { kind: CatBubble; until: number } | null = null
  private cues: Partial<Record<PetId, StageCue>> = {}
  private clicks: Record<PetId, number[]> = { cat: [], clawd: [] }
  private nextClick: Record<PetId, 'poke' | 'hop'> = { cat: 'poke', clawd: 'poke' }
  /** Whose turn the next daily clip is, as Prism's theaterCursor. */
  private theaterCursor = 0

  constructor(props: StageProps) {
    this.props = props
    const previous = props.initial
    if (previous && fits(previous, props) && !previous.cat.moving && !previous.clawd.moving) {
      this.frame = copyFrame(previous)
    } else {
      this.frame = homeStage(props)
      this.dirty = previous !== null
    }
  }

  configure(props: StageProps) {
    if (!fits(this.frame, props)) {
      this.stopDuet()
      this.grip = null
      this.flight = {}
      this.frame = homeStage(props)
      this.dirty = true
    }
    if (this.props.busy !== props.busy) this.activity()
    if (props.solo === true && this.props.solo !== true) {
      this.stopDuet()
      if (this.frame.rider !== null) {
        this.frame.rider = null
        this.place('clawd', this.frame.clawd.x, 0, false)
      }
    }
    this.props = props
  }

  hit(point: Point): PetId | null {
    const ids = this.frame.rider === 'cat' ? PET_IDS : (['clawd', 'cat'] as const)
    for (const id of ids) {
      if (id === 'cat' && this.props.solo === true) continue
      const pet = this.frame[id]
      const floor = this.frame.rows - pet.lift
      if (Math.abs(point.x - pet.x) <= PET_COLS[id] / 2 && point.y >= floor - HIT_ROWS && point.y <= floor) {
        return id
      }
    }
    return null
  }

  press(point: Point, time: number) {
    const id = this.hit(point)
    if (!id) return
    this.activity(id === 'cat')
    if (id === 'cat') this.catExpression = null
    delete this.flight[id]
    this.grip = {
      id, origin: point, previous: point, position: { ...this.frame[id] },
      lastMove: time, downAt: this.now, vx: 0, vy: 0, petted: false, dragged: false,
    }
  }

  catBubble(): CatBubble | null {
    if (this.grip?.id === 'cat' && this.grip.dragged) return 'heart'
    return this.catExpression && this.now < this.catExpression.until ? this.catExpression.kind : null
  }

  private showCatBubble(kind: CatBubble, ms = 950) {
    this.catExpression = { kind, until: this.now + ms }
  }

  feed(point: Point, kind: 'feedDonut' | 'feedCoffee') {
    const id = this.hit(point)
    if (!id) return
    this.activity()
    this.clicks[id] = []
    if (id === 'cat') this.catExpression = null
    this.cue(id, kind)
  }

  move(point: Point, motionReduced: boolean, time: number) {
    const grip = this.grip
    if (!grip) return
    const { id, origin, position } = grip
    const dx = point.x - origin.x
    const dy = origin.y - point.y
    if (!grip.dragged) {
      if (Math.hypot(dx * DX_PX, dy * DY_PX) <= 7) return
      grip.dragged = true
      this.clicks[id] = []
      delete this.flight[id]
      if (this.frame.rider === id) {
        this.frame.rider = null
        this.dirty = true
      }
    }
    const seconds = clamp((time - grip.lastMove) / 1000, 0.008, 0.08)
    const vx = (point.x - grip.previous.x) / seconds
    const vy = (grip.previous.y - point.y) / seconds
    grip.vx = clamp(grip.vx * 0.35 + vx * 0.65, -110, 110)
    grip.vy = clamp(grip.vy * 0.35 + vy * 0.65, -48, 48)
    grip.previous = point
    grip.lastMove = time
    this.place(id, position.x + dx, position.lift + dy, !motionReduced)
  }

  release(point: Point, motionReduced: boolean, time: number) {
    const grip = this.grip
    if (!grip) return
    if (point.x !== grip.previous.x || point.y !== grip.previous.y) this.move(point, motionReduced, time)
    this.grip = null
    this.activity()
    const { id } = grip
    if (!grip.dragged) {
      if (!grip.petted) this.click(id, time)
      if (this.frame.rider !== id && this.frame[id].lift > 0) {
        if (motionReduced) this.land(id, false)
        else this.flight[id] = { vx: 0, vy: 0, bounces: 0 }
      }
      return
    }

    const fresh = time - grip.lastMove <= 55
    const vx = fresh ? grip.vx * 0.85 : 0
    const vy = fresh ? grip.vy * 0.85 : 0
    const speed = Math.hypot(vx * DX_PX, vy * DY_PX)
    if ((motionReduced || speed < 270) && this.snap(id)) return
    if (id === 'cat' && speed > 135) this.showCatBubble('bang')
    if (motionReduced) {
      this.land(id, false)
    } else {
      if (speed > 135) this.unstackFrom(id, vx < 0 ? 1 : -1)
      this.flight[id] = { vx, vy, bounces: 0 }
      this.place(id, this.frame[id].x, this.frame[id].lift, true)
    }
  }

  step(focused: boolean, motionReduced: boolean) {
    this.now = nextTick(this.now)
    if (!focused || motionReduced) {
      this.stopDuet()
      for (const id of PET_IDS) {
        if (this.flight[id]) this.land(id, false)
      }
      if (!focused && this.grip) {
        if (this.frame.rider !== this.grip.id) this.land(this.grip.id, false)
        this.grip = null
      }
    }
    if (focused && this.grip && !this.grip.dragged && !this.grip.petted && this.now - this.grip.downAt >= HOLD_MS) {
      this.grip.petted = true
      this.clicks[this.grip.id] = []
      this.nextClick[this.grip.id] = 'hop'
      this.activity()
      if (this.grip.id === 'cat') this.showCatBubble('heart', 1100)
      this.cue(this.grip.id, 'poke')
    }
    for (const id of PET_IDS) {
      const motion = this.flight[id]
      if (motion) this.fly(id, motion)
    }
    if (focused && !motionReduced && !this.props.busy && !this.grip && !this.flight.cat && !this.flight.clawd && !this.frame.rider) {
      this.theater()
    }
    const cues = this.cues
    const moving = this.grip?.dragged || this.flight.cat || this.flight.clawd || this.duet?.kind === 'catRub'
    const frame = this.dirty && !moving ? copyFrame(this.frame) : null
    this.cues = {}
    if (frame) this.dirty = false
    return { cues, frame }
  }

  private click(id: PetId, time: number) {
    const clicks = [...this.clicks[id].filter(at => time - at <= TICKLE_MS), time]
    if (clicks.length >= 4) {
      this.clicks[id] = []
      if (id === 'cat') this.showCatBubble('question')
      this.cue(id, 'tickle')
    } else {
      this.clicks[id] = clicks
      if (id === 'cat') this.showCatBubble(this.nextClick[id] === 'poke' ? 'bang' : 'question')
      this.cue(id, this.nextClick[id])
      this.nextClick[id] = this.nextClick[id] === 'poke' ? 'hop' : 'poke'
    }
  }

  private cue(id: PetId, kind: StageAction | StageDaily, idleMs: number | null = null) {
    const left = this.frame[id].x > this.frame[other(id)].x
    this.cues[id] = { kind, idleMs, mirror: id === 'cat' ? !left : left }
  }

  private activity(keepCatPosition = false) {
    this.stopDuet(keepCatPosition)
    this.lastActivity = this.now
    this.showAt = this.now + 4600 + Math.random() * 2600
  }

  private place(id: PetId, x: number, lift: number, moving: boolean) {
    const rider = this.frame.rider
    const carrying = rider !== null && rider !== id
    const width = carrying ? Math.max(PET_COLS[id], PET_COLS[rider]) : PET_COLS[id]
    const next = {
      x: clamp(x, width / 2, this.frame.columns - width / 2),
      lift: clamp(lift, 0, maxLift(this.frame) - (carrying ? PERCH : 0)),
      moving,
    }
    const previous = this.frame[id]
    if (next.x === previous.x && next.lift === previous.lift && next.moving === previous.moving) return
    this.frame[id] = next
    if (carrying) this.frame[rider] = { x: next.x, lift: next.lift + PERCH, moving }
    this.dirty = true
  }

  private snap(id: PetId, crossedPerch = false) {
    if (this.props.solo === true || this.frame.rider || maxLift(this.frame) < PERCH) return false
    const partner = other(id)
    const base = this.frame[partner]
    const top = this.frame[id]
    const nearPerch = top.lift >= PERCH - 0.4 && top.lift <= PERCH + 0.85
    if (this.flight[partner] || base.lift > 0.1 || Math.abs(top.x - base.x) > 3.5 || (!nearPerch && !crossedPerch)) {
      return false
    }
    const half = Math.max(PET_COLS.cat, PET_COLS.clawd) / 2
    const x = clamp(base.x, half, this.frame.columns - half)
    this.frame[partner] = { x, lift: 0, moving: false }
    this.frame[id] = { x, lift: PERCH, moving: false }
    this.frame.rider = id
    delete this.flight[id]
    this.dirty = true
    this.cue(id, 'stack')
    return true
  }

  private unstackFrom(id: PetId, sign: number) {
    const rider = this.frame.rider
    if (!rider || rider === id) return
    this.frame.rider = null
    this.dirty = true
    if (rider === 'cat') this.showCatBubble('bang')
    this.flight[rider] = { vx: sign * 18, vy: 5, bounces: 0 }
    this.place(rider, this.frame[rider].x, this.frame[rider].lift, true)
  }

  private fly(id: PetId, motion: Motion) {
    const dt = FRAME_MS / 1000
    const pet = this.frame[id]
    const drag = Math.pow(0.97, FRAME_MS / 40)
    motion.vy = (motion.vy - 80 * dt) * drag
    motion.vx *= drag
    const x = pet.x + motion.vx * dt
    const lift = pet.lift + motion.vy * dt
    this.place(id, x, lift, true)
    if (this.frame[id].x !== x) motion.vx *= -0.45
    if (this.frame[id].lift < lift) motion.vy *= -0.45
    const crossedPerch = pet.lift >= PERCH && lift <= PERCH
    if (motion.vy <= 0 && this.snap(id, crossedPerch)) return
    if (lift > 0) return

    if (motion.bounces < 2 && motion.vy < -8) {
      motion.vy *= -0.36
      motion.vx *= 0.82
      motion.bounces += 1
    } else {
      this.land(id, true)
    }
  }

  private land(id: PetId, animate: boolean) {
    delete this.flight[id]
    const pet = this.frame[id]
    this.place(id, pet.x, 0, false)
    if (this.props.solo !== true && !this.frame.rider && !this.flight[other(id)]) {
      const buddy = this.frame[other(id)]
      const gap = (PET_COLS.cat + PET_COLS.clawd) / 2
      if (Math.abs(pet.x - buddy.x) < gap) {
        const sign = pet.x === buddy.x ? (id === 'cat' ? 1 : -1) : Math.sign(pet.x - buddy.x)
        const x = petX(id, buddy.x + sign * gap, this.frame.columns)
        this.place(id, x, 0, false)
        if (Math.abs(x - buddy.x) < gap) this.place(other(id), x - sign * gap, 0, false)
      }
    }
    if (animate) this.cue(id, 'land')
  }

  private theater() {
    const idleMs = this.now - this.lastActivity
    if (this.duet) {
      const duet = this.duet
      const time = this.now - duet.start
      if (duet.kind === 'catRub') {
        if (time < 480) {
          this.place('cat', duet.catFrom + (duet.catTo - duet.catFrom) * time / 480, 0, false)
        } else if (time < 2080) {
          this.place('cat', duet.catTo, 0, false)
          if (!duet.greeted) {
            this.cue('cat', 'catRub', idleMs)
            duet.greeted = true
          }
          if (time >= 880 && !duet.replied) {
            this.cue('clawd', 'catRub', idleMs)
            duet.replied = true
          }
        } else {
          const progress = clamp((time - 2080) / 480, 0, 1)
          this.place('cat', duet.catTo + (duet.catFrom - duet.catTo) * progress, 0, false)
        }
      }
      if (time >= 2560) this.duet = null
      return
    }

    // Leave enough time for a full duet before the band's own doze animation, and match Prism's 30% duet chance.
    if (this.now < this.showAt || idleMs + 2560 >= this.props.dozeMs) return
    this.showAt = this.now + 4600 + Math.random() * 2600
    const solo = this.props.solo === true
    if (solo || Math.random() >= 0.3) {
      // Prism's other 70%: one companion, each in turn, plays a daily clip, or one time in 16 an egg.
      const ids: readonly PetId[] = solo ? ['clawd'] : PET_IDS
      const id = ids[this.theaterCursor % ids.length]!
      this.theaterCursor += 1
      const kind = Math.random() < 0.06 ? EGGS[Math.floor(Math.random() * EGGS.length)]! : pickDaily(id, new Date().getHours())
      this.cue(id, kind, idleMs)
      return
    }
    const roll = Math.random()
    const kind = roll < 0.4 ? 'chatGreet' : roll < 0.65 ? 'lookNod' : roll < 0.85 ? 'catRub' : 'readAlong'
    const catFrom = this.frame.cat.x
    const direction = catFrom <= this.frame.clawd.x ? -1 : 1
    const catTo = petX('cat', this.frame.clawd.x + direction * 5.6, this.frame.columns)
    this.duet = { kind, start: this.now, catFrom, catTo, greeted: false, replied: false }
    if (kind === 'catRub') return
    for (const id of PET_IDS) this.cue(id, kind, idleMs)
  }

  private stopDuet(keepCatPosition = false) {
    const duet = this.duet
    if (!duet) return
    this.duet = null
    if (duet.kind === 'catRub' && !keepCatPosition) this.place('cat', duet.catFrom, 0, false)
    for (const id of PET_IDS) this.cue(id, 'resumeIdle', this.now - this.lastActivity)
  }
}

const STAGE_ACTIONS: ReadonlySet<string> = new Set<StageAction>([
  'poke', 'hop', 'tickle', 'feedDonut', 'feedCoffee', 'land', 'stack',
  'chatGreet', 'lookNod', 'catRub', 'readAlong', 'resumeIdle',
])

export function isStageDuet(kind: string | null): boolean {
  return kind === 'chatGreet' || kind === 'lookNod' || kind === 'catRub' || kind === 'readAlong'
}

/**
 * Prism's daily pools (DAILY_POOL), cast from the clips Facet draws: its letter, plant, butterfly
 * and walk have no art here, so the pools keep the rest and add a look about and a gaze. Weights
 * as Prism's DAILY_WEIGHTS.
 */
export const DAILY_POOL: Record<PetId, readonly (readonly [StageDaily, number])[]> = {
  clawd: [['dailyStretch', 1], ['dailyYawn', 0.6], ['dailyWave', 1.3], ['dailySpin', 1], ['dailySnack', 1], ['dailyLook', 1], ['dailyGaze', 1]],
  cat: [['dailyStretch', 1.1], ['dailySpin', 1], ['dailySnack', 1], ['dailyLook', 1], ['dailyGaze', 1], ['dailyTilt', 1], ['dailyWave', 1]],
}
const NIGHT_BOOST: ReadonlySet<StageDaily> = new Set<StageDaily>(['dailyStretch', 'dailyYawn'])
/** Prism's eggs (onFire, cheerSticks) by the scenes Facet has for them. */
export const EGGS: readonly StageDaily[] = ['eggFire', 'eggCheer']

/** A weighted pick from `id`'s daily pool; from 23:00 to 5:00 yawns and stretches count thrice. */
export function pickDaily(id: PetId, hour: number, roll = Math.random()): StageDaily {
  const night = hour >= 23 || hour < 5
  const pool = DAILY_POOL[id]
  const weights = pool.map(([kind, weight]) => weight * (night && NIGHT_BOOST.has(kind) ? 3 : 1))
  let left = roll * weights.reduce((sum, w) => sum + w, 0)
  for (let i = 0; i < pool.length; i++) {
    left -= weights[i]!
    if (left < 0) return pool[i]![0]
  }
  return pool[pool.length - 1]![0]
}

/** A clip the stage plays on its own (a duet, a daily clip, an egg): no one's activity, kept local. */
export function isStageTheater(kind: string | null): boolean {
  return isStageDuet(kind) || (kind !== null && (kind.startsWith('daily') || kind.startsWith('egg')))
}

export function readStageCue(input: unknown): PostedCue | null {
  const cue = input as Partial<PostedCue> | null
  if (!cue || typeof cue.kind !== 'string' || !STAGE_ACTIONS.has(cue.kind) || typeof cue.mirror !== 'boolean') return null
  if (cue.idleMs !== null && (typeof cue.idleMs !== 'number' || !Number.isFinite(cue.idleMs) || cue.idleMs < 0 || cue.idleMs > 60_000)) return null
  return { kind: cue.kind, idleMs: cue.idleMs, mirror: cue.mirror }
}

export function readStageFrame(input: unknown): StageFrame | null {
  const frame = input as Partial<StageFrame> | null
  if (!frame || typeof frame.columns !== 'number' || typeof frame.rows !== 'number') return null
  const { columns, rows, rider, cat, clawd } = frame
  if (!Number.isFinite(columns) || !Number.isFinite(rows) || columns < 16 || columns > 44 || rows < STAGE_MIN_ROWS || rows > STAGE_MAX_ROWS) return null
  if (rider !== null && rider !== 'cat' && rider !== 'clawd') return null
  const valid = (pet: StagePet | undefined) => pet && Number.isFinite(pet.x) && Number.isFinite(pet.lift) &&
    pet.x >= 0 && pet.x <= columns && pet.lift >= 0 && pet.lift <= maxLift({ columns, rows }) + 0.001 &&
    typeof pet.moving === 'boolean'
  if (!cat || !clawd || !valid(cat) || !valid(clawd)) return null
  return {
    columns, rows, rider,
    cat: { x: cat.x, lift: cat.lift, moving: cat.moving },
    clawd: { x: clawd.x, lift: clawd.lift, moving: clawd.moving },
  }
}
