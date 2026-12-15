// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (original themes and design)
// Modified 2026-12-04: new file; applies the ported palettes, horizon-glow
// backdrop and message styling through the Claude Code mod API.
// Modified 2026-12-04: lighter default glass and /facet glass, so the glow
// shows through the sidebar and other frosted panels.
// Modified 2026-12-04: composer HUD (telemetry pill, context vial, quota), prism
// rim, pixel companions, crystal run indicator and a right-click /btw row,
// after Obsidian Prism.
// Modified 2026-12-06: bundle Shard and Mochi, with Shard also available alone.
// Modified 2026-12-06: the footer's figures kept with the conversation, and on opening one again
// its turns and steps counted from its transcript, not from this launch.
// Modified 2026-12-04: the rest (idle, look, sleep) plays inside the SVG with no
// timers; a click on the companions plays Prism's petting, spin hop or tickle.
// Modified 2026-12-04: Clawd and the cat are drawn and clicked apart: Clawd acts out
// the app (thinking with Prism's head tilt, typing, compacting, a cheer or a worry at the
// turn's end, then idle, a look, sleep); the cat keeps its own idle and doze and sleeps
// while Clawd works; a click plays a reaction for the one clicked alone.
// Modified 2026-12-05: align Prism's pair and give each pet a definite desktop hit region.
// Modified 2026-12-05: render the two-pet stage and handle its Client's poses and positions.
// Modified 2026-12-05: route software expressions only to Clawd and mark failed tool calls.
// Modified 2026-12-05: footer figures taken as the engine pushes them (session.measure), tok/s
// over streamed time with time to first token, reset times kept, and the context fill
// cleared after a compaction instead of left at its old height.
// Modified 2026-12-05: the last look applied is kept across sessions and set first at
// session.start, with settings read together and pet art no longer loaded with this module.
// Modified 2026-12-05: restore the cached theme before reading preferences, and submit the theme before command and parts setup.
// Modified 2026-12-05: the ask glow and Clawd's tilt on every wait on the person (session.state),
// a permission prompt included, after Prism's conv-aura.js awaiting-decision state.
// Modified 2026-12-05: round three wired in: /facet accent, corner and sound tool, code
// themes, pinned fallback scenes, the reply-start and long-task waves, scheme-aware pets,
// and the usage pane's own books kept by this module's one turn.step hook.
// Modified 2026-12-05: Clawd works, not thinks, while a tool call streams its arguments.
// Modified 2026-12-05: beside a backdrop mod (Anthropic's theme-examples), Facet dresses that
// mod's backdrop with its colors, style and sound instead of replacing it, re-applies it
// after a Facet change, and brings its own prism backdrop back when that mod clears.
// Modified 2026-12-05: Prism's faceted Smoked Obsidian bubbles and keycap tool rows
// (hooks/facets.js) in place of the flat ones, and /facet bubble classic|prism|aura.
// Modified 2026-12-05: the person's own wallpaper as a vector scene under the glow
// (/facet wallpaper, after Prism's Wallpaper Beta), and Prism's ripple modes, home only
// by default (/facet ripple), told to the shader with an empty-conversation flag.
// Modified 2026-12-04: the backdrop plays on the GPU (backdrop-shader.ts: Prism's horizon
// glow and dot field from ripple-core.js, a prism light round the message box, a ripple
// where the pointer presses) over the SVG scene; smoked-glass tints per palette;
// optional crystal chime cues (/facet sound); fuller message and tool-row styling after
// Prism's style.css; the crystal spinner's color and tempo follow the turn's mode.
// Modified 2026-12-05: message and tool-row style per color scheme, borders on the
// design system's border token, and /facet blur for the frosted panels.
// Modified 2026-12-05: a theme not drawn yet (no surface attached) no longer pins a status line.
// Modified 2026-12-05: the backdrop shader is told the scheme, rim tone, aura strength and
// event pulses (error, done, ask); /facet rim and /facet aura; the band's static rim line
// gives way while the shader draws the composer light.
// Modified 2026-12-05: /facet's handler named and handed to the settings pane, whose buttons
// never reached it through $.command.run (the engine skips a plugin's own hooks there).
// Modified 2026-12-05: the plugin's own settings page (its userConfig, Desktop Settings → Plugins →
// Facet → Settings) kept in step with the store: read in at session.start, written back after
// every /facet change, and filled from the store once, the first time this build runs.
// Modified 2026-12-05: a value saved on that page takes effect in the running session (on the next
// prompt, /facet command, pane press or pane opening), judged against a snapshot of the page so a
// refused write is never mistaken for a save there.
// Modified 2026-12-06: Prism's four motion levels (off, subtle: the glow standing still, standard:
// moving without the reply's surge or a long task's echo, ultra), a 30 or 60 fps cap (two shader files),
// a switch for Facet's right-click entries, and the defaults and ranges read from the table.
// Modified 2026-12-06: session.start no longer waits on the usage figures, which follow once the
// session is up.
// Modified 2026-12-06: only posted stage cues reach the session; theater clips stay on the surface.
// Modified 2026-12-06: shown as Facet crystal (the plugin id and /facet stay).
// Modified 2026-12-06: the companions doze after 3 minutes idle (2 in the quiet hours), not 45 s (30 s).
// Modified 2026-12-06: text in the language chosen with /facet lang (hooks/i18n.js); the settings page's until the store holds one.
// Modified 2026-12-11: the crystal spinner only while the row says Working (处理中); thinking and tool steps keep Claude's own animation.
//
// This program is free software: you can redistribute it and/or modify it under
// the terms of the GNU General Public License as published by the Free Software
// Foundation, version 3. It is distributed WITHOUT ANY WARRANTY; see LICENSE.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionMeasureInput, ThemeColors, ThemeSetArgs, ThemeStyle } from 'claude-code'

import type { Actor, CatLead, ClawdLead, ExternalBackdrop, Lead, Palette, Parts, Phase, StageFrame, StageLead } from '../types'
import { isStageDuet, readStageCue, readStageFrame, STAGE_MAX_ROWS, STAGE_MIN_ROWS, stageSize } from './pets-stage'
import type { PostedCue } from './pets-stage'
import type { CatBase } from './pets.js'
import { DEFAULT_PET_MODE, resolvePetMode } from './pet-mode.js'
import type { PetTouchProps } from './pet-touch'
import { EMPTY_TELEMETRY, rimSvg, streamSpeed } from './hud.js'
import { addStep, EMPTY_SPLIT } from './panes-math.js'
import { BACKDROP_PLUGINS, dressBackdrop, replayArgs, sceneOf } from './coexist.js'
import { BUBBLE_STYLES, DEFAULT_BUBBLE, facetStyle } from './facets.js'
import type { BubbleStyle } from './facets.js'
import { SETTINGS_PANE, SETTINGS_TITLE, USAGE_PANE, USAGE_TITLE } from './panes-ids.js'
import { LANG_NAMES, setLang, tr } from './i18n.js'
import { crystalFor, finishKind, PULSE_KINDS, RIM_TONES, RIPPLE_MODES, shaderValues } from './backdrop.js'
import { isBackgroundWaitTool } from './status-ring.js'
import type { Pulse, RimTone, RippleMode } from './backdrop.js'
import { CHIMES, CHIMES_WITH_TOOL } from './sound.js'

import { makeColors } from './make-colors.js'
import { ACCENT_TONES, CODE_THEMES, CORNER_PRESETS, DEFAULT_ACCENT, DEFAULT_CORNER, DEFAULT_LOOK, LOOKS, MODES } from './palettes.js'
import type { AccentTone, CornerPreset, LookName, ModeName } from './palettes.js'
import { isWallScene, sceneFor, sceneSvg, wallSceneFor } from './scene.js'
import { parseWallpaper, settingFromCommand, WALL_RANGES, WALL_SOURCE_LIMIT, wallSettings } from './wallpaper.js'
import type { WallSettings } from './wallpaper.js'
import { register as registerHudRow } from './hud-row'
import { register as registerTranscript } from './transcript'
import { register as registerPanes } from './panes'
import { changedKeys, CONFIG_KEYS, PART_KEYS, pageSettings, sanitize, SETTINGS_KEYS, SETTINGS_SCHEMA, settingsFrom, STORE_MENU } from './settings-schema.js'
import type { FrameRate, MotionLevel, SettingKey, Settings, SettingValue } from './settings-schema.js'

const STORE_LOOK = 'look'
const STORE_MOTION = 'motion'
const STORE_GLASS = 'glass'
const STORE_SOUND = 'sound'
const STORE_BLUR = 'blur'
const STORE_RIM = 'rim'
const STORE_AURA = 'aura'
const STORE_PARTS = 'parts'
const STORE_ACCENT = 'accent'
const STORE_CORNER = 'corner'
const STORE_SOUND_TOOL = 'soundTool'
const STORE_BUBBLE = 'bubble'
const STORE_RIPPLE = 'ripple'
/** The person's wallpaper as vector SVG text, and its settings. */
const STORE_WALL_SVG = 'wallSvg'
const STORE_WALL = 'wall'
const STORE_FPS = 'fps'
/** The language Facet's text is drawn in (settings-schema `lang`). */
const STORE_LANG = 'lang'
/** The settings page's language as this load read it: the choice while the store holds none. */
let pageLang: unknown
/** The language chosen: the store's, else the settings page's. */
async function chosenLang($: EngineInterface): Promise<unknown> {
  return (await $.store.get(STORE_LANG).catch(() => undefined)) ?? pageLang
}
/** The look apply() last set, with what the backdrop reads, for the next session's first moment. */
const STORE_LOOK_CACHE = 'lookCache'
/** True after the first fill succeeds, or 'partial' while refused rows still need a retry. */
const STORE_PAGE_SYNCED = 'settingsPageSynced'
// The settings page as Facet last saw it, by field: a row that differs from it was saved there.
const STORE_PAGE_SEEN = 'settingsPageSeen'

/**
 * The crystal shows only while the spinner row says the bare "Working" word, in any of the
 * app's languages (處理中 on zh-TW); a named step (正在執行 指令, Creating notes.md) and
 * thinking keep Claude's own animation. The word, not the mode, says this: the desktop
 * pairs 處理中 with requesting and tool-use alike. Modified 2026-12-11.
 */
const WORKING_WORDS = new Set(['working', '處理中', '处理中', '処理中', '작업 중'])

function showsCrystal(mode: string, text: string): boolean {
  return mode !== 'thinking' && WORKING_WORDS.has(text.trim().replace(/(…|\.\.\.)$/, '').trim().toLowerCase())
}

const DEFAULT_PARTS: Parts = { hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: DEFAULT_PET_MODE }

const STAGE_KEY = 'facet-pet-stage'
const CAT_STAGE_LEADS = new Set<string>([
  'poke', 'hop', 'tickle', 'feedDonut', 'feedCoffee', 'land', 'stack',
  'chatGreet', 'lookNod', 'readAlong', 'catRub',
])
const OVERLAY_LEADS = new Set<string>([
  ...CAT_STAGE_LEADS,
  'salute', 'wow', 'gaze', 'worry', 'happy', 'error', 'typeWrite', 'codeCopied', 'tilt', 'toolError',
  'yawn', 'stretch', 'slashCompact',
  'slashPlan', 'slashGoal', 'slashBoost', 'slashTeam', 'slashBrowser',
  'slashSchedule', 'slashGrill', 'slashLearnBulb', 'slashLearnBook',
])

const SLASH_THEATER: Record<string, { clawd: ClawdLead; cat: CatLead; catMirror?: boolean }> = {
  plan: { clawd: 'slashPlan', cat: 'tilt' },
  goal: { clawd: 'slashGoal', cat: 'salute' },
  boost: { clawd: 'slashBoost', cat: 'wow' },
  teamwork: { clawd: 'slashTeam', cat: 'salute' },
  swarm: { clawd: 'slashTeam', cat: 'salute' },
  browser: { clawd: 'slashBrowser', cat: 'wow' },
  compact: { clawd: 'slashCompact', cat: 'slashCompact', catMirror: true },
  schedule: { clawd: 'slashSchedule', cat: 'lookNod' },
  'grill-me': { clawd: 'slashGrill', cat: 'lookNod' },
  learn: { clawd: 'slashLearnBulb', cat: 'slashLearnBook' },
}

const FILE_EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const HIGH_EFFORTS = new Set(['high', 'max', 'xhigh'])
const HIGH_VIAL_PERCENT = 85
const HIGH_VIAL_COOLDOWN_MS = 600_000
const LEAD_STALE_MS = 3500
const LONG_TASK_MS = 15_000

const telemetry = atom({ plugin: 'facet', key: 'telemetry' } as const, EMPTY_TELEMETRY)
const phase = atom({ plugin: 'facet', key: 'phase' } as const, 'idle' as Phase)
const palette = atom({ plugin: 'facet', key: 'palette' } as const, 'obsidian' as Palette)
const parts = atom({ plugin: 'facet', key: 'parts' } as const, DEFAULT_PARTS)
const activeTools = atom({ plugin: 'facet', key: 'activeTools' } as const, 0)
const prismWriting = atom({ plugin: 'facet', key: 'prismWriting' } as const, false)
const waitingBg = atom({ plugin: 'facet', key: 'waitingBg' } as const, false)
const NO_ACTOR = { kind: null, at: 0, beat: 0, n: 0 }
const NO_LEAD: Lead = { clawd: NO_ACTOR, cat: NO_ACTOR }
/** Shaped: a value an older build stored (one lead for both) reads as NO_LEAD. */
const lead = atom({ plugin: 'facet', key: 'lead' } as const, NO_LEAD, { shape: 'pets-2' })

const prismStage = atom({ plugin: 'facet', key: 'prismStage' } as const, null as StageFrame | null)
/** The usage pane's books, main conversation and subagents apart (panes.tsx draws them). */
const usageBooks = atom({ plugin: 'facet', key: 'usage' } as const, EMPTY_SPLIT)
/** Another mod's backdrop standing in this session, which Facet dresses; null while Facet's own stands. */
/** True until the conversation's first turn: Prism ripples on the home screen alone by default. */
const homeScreen = atom({ plugin: 'facet', key: 'homeScreen' } as const, true)
const externalBackdrop = atom({ plugin: 'facet', key: 'externalBackdrop' } as const, null as ExternalBackdrop | null)

function clockNow($: EngineInterface): Promise<number> {
  return $.clock.now().catch(() => Date.now())
}

function bumpActivity(l: Lead): number {
  return (l.activity ?? 0) + 1
}

/**
 * An actor's base moved on (work began or ended, a tool started, compaction): what it was
 * playing stops, and `kind`, when given, plays once at the start of the new base.
 */
function shift<K extends string>(actor: Actor<K>, kind?: K, now?: number): Actor<K> {
  const beat = actor.beat + 1

  return kind === undefined
    ? { ...actor, beat }
    : { kind, beat, at: beat, n: actor.n + 1, since: now }
}

/** A stage gesture or duet plays over the current base. */
function applyStageCue<K extends string>(actor: Actor<K>, cue: PostedCue, now?: number): Actor<K | StageLead> {
  if (cue.kind === 'resumeIdle' && (actor.at !== actor.beat || !isStageDuet(actor.kind))) return actor
  return {
    ...actor,
    kind: cue.kind === 'resumeIdle' ? null : cue.kind,
    at: actor.beat,
    n: actor.n + 1,
    idleMs: cue.idleMs,
    mirror: cue.mirror,
    since: cue.kind === 'resumeIdle' ? undefined : now,
  }
}

/** Trigger a one-shot software behavior or reaction over the companion's current base. */
function cueActor<K extends string>(actor: Actor<K>, kind: K, mirror = false, now?: number): Actor<K> {
  return { ...actor, kind, at: actor.beat, n: actor.n + 1, mirror, since: now }
}

/** The clip an actor plays first now, if any: set on this beat, fit for the base, and still fresh. */
function opening<K extends string>(actor: Actor<K>, fits: (kind: K) => boolean, now: number): K | null {
  if (actor.kind === null || actor.at !== actor.beat) return null
  if (actor.since !== undefined && now - actor.since > LEAD_STALE_MS) return null
  return OVERLAY_LEADS.has(actor.kind) || fits(actor.kind) ? actor.kind : null
}

// Defaults and ranges come from the settings table (settings-schema.js), the one place they live.
/** How opaque the frosted panels (sidebar included) are over the glow, in percent. */
const { default: DEFAULT_GLASS, min: GLASS_MIN = 10, max: GLASS_MAX = 90 } = SETTINGS_SCHEMA.glass as { default: number; min?: number; max?: number }
/** How far the backdrop blurs behind the frosted panels, in points (ThemeBackdropGlass: 0 to 64). */
const { default: DEFAULT_BLUR, min: BLUR_MIN = 0, max: BLUR_MAX = 64 } = SETTINGS_SCHEMA.blur as { default: number; min?: number; max?: number }
/** The backdrop glow's strength, in percent: the shader's `aura` value is this over 100. */
const DEFAULT_AURA = SETTINGS_SCHEMA.aura.default as number

const ABOUT =
  'Facet crystal — Claude Code port of Obsidian Prism by RMvdesi (github.com/RMvdesi/obsidian-prism), GPL-3.0-only. ' +
  'Not affiliated with or endorsed by RMvdesi, Anthropic or Google.'

function modeInput(name: ModeName, accent: string | null = null) {
  const m = MODES[name]

  return { gray: m.gray, roles: accent === null ? m.roles : { ...m.roles, accent } }
}

function isAccent(value: unknown): value is AccentTone {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ACCENT_TONES, value)
}

function isBubble(value: unknown): value is BubbleStyle {
  return typeof value === 'string' && (BUBBLE_STYLES as readonly string[]).includes(value)
}

function isCorner(value: unknown): value is CornerPreset {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CORNER_PRESETS, value)
}

/** The colors of one look, with Prism's bubble color for the person's messages. */
function lookColors(name: LookName, accent: AccentTone = DEFAULT_ACCENT): { colors: ThemeColors; problems: string[] } {
  const look = LOOKS[name]
  const tone = ACCENT_TONES[accent]
  const code = CODE_THEMES[look.scene]
  const { theme, problems } = makeColors({
    label: `Facet · ${look.label}`,
    id: `facet-${name}`,
    dark: look.dark ? modeInput(look.dark, tone.dark) : undefined,
    light: look.light ? modeInput(look.light, tone.light) : undefined,
    only: look.dark === undefined ? 'light' : look.light === undefined ? 'dark' : undefined,
    // The highlighter of each mode the look draws: a pinned look names its own alone.
    codeTheme: {
      ...(look.dark ? { dark: code.dark } : {}),
      ...(look.light ? { light: code.light } : {}),
    },
  })
  const inputs = { ...theme.inputs }

  for (const mode of ['dark', 'light'] as const) {
    const source = look[mode]
    const given = inputs[mode]

    if (source !== undefined && given !== undefined) {
      inputs[mode] = { ...given, 'bg-user-message': MODES[source].bubble }
    }
  }

  return { colors: { ...theme, inputs }, problems }
}

type LookOptions = {
  motion: boolean
  glass: number
  blur: number
  sound: boolean
  soundTool?: boolean
  accent?: AccentTone
  corner?: CornerPreset
  bubble?: BubbleStyle
  /** A stored wallpaper replaces the prism scene. */
  wall?: boolean
}

function buildLook(name: LookName, options: LookOptions): { look: ThemeSetArgs; problems: string[] } {
  const entry = LOOKS[name]
  const { colors, problems } = lookColors(name, options.accent)
  const pinned = entry.dark === undefined ? 'light' : entry.light === undefined ? 'dark' : undefined
  // A tint is one raw color: a look that pins its mode gets its palette's smoked glass; a look
  // that follows the app's mode keeps the panel color, which follows the mode with it.
  const mode = pinned === 'dark' ? entry.dark : pinned === 'light' ? entry.light : undefined
  const tint = mode === undefined ? {} : { tint: MODES[mode].glassTint }
  const look: ThemeSetArgs = {
    colors,
    style: facetStyle({
      scheme: pinned ?? 'auto',
      palette: entry.scene,
      corner: options.corner,
      bubble: options.bubble,
      accent: options.accent,
    }),
    ...(pinned ? { overrideColorScheme: pinned } : {}),
    ...(options.motion
      ? { backdrop: { scene: options.wall ? wallSceneFor(pinned ?? 'auto') : sceneFor(entry.scene, pinned ?? 'auto'), glass: { blur: options.blur, opacity: options.glass / 100, ...tint } } }
      : {}),
    ...(options.sound ? { sound: options.soundTool ? CHIMES_WITH_TOOL : CHIMES } : {}),
  }

  return { look, problems }
}

function glassOf(value: unknown): number {
  return typeof value === 'number' && value >= GLASS_MIN && value <= GLASS_MAX ? value : DEFAULT_GLASS
}

function blurOf(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= BLUR_MIN && value <= BLUR_MAX ? value : DEFAULT_BLUR
}

/** Stored parts, from any build: an older one lacks `fold` and `toolrows`, which then take the defaults. */
function isParts(value: unknown): value is Partial<Parts> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

let lastVialWarnAt = -HIGH_VIAL_COOLDOWN_MS

/** Reads the context fill and rate-limit windows into the pill, and warns Clawd when context >= 85%. */
async function refreshUsage($: EngineInterface, allowVialWarn = true): Promise<void> {
  await takeUsage($, await $.session.usage(), allowVialWarn)
}

/** An ISO reset time as epoch milliseconds, or null. */
function resetMs(iso: string | undefined): number | null {
  const ms = iso === undefined ? NaN : Date.parse(iso)

  return Number.isFinite(ms) ? ms : null
}

/**
 * Takes the engine's figures, polled or pushed by session.measure. The context fill is
 * absent from a compaction to the next response: it reads unknown then, not its old height.
 */
async function takeUsage(
  $: EngineInterface,
  usage: Pick<SessionMeasureInput, 'context' | 'rateLimits'>,
  allowVialWarn: boolean,
): Promise<void> {
  const five = usage.rateLimits.find(one => one.kind === 'five_hour')
  const week = usage.rateLimits.find(one => one.kind === 'seven_day')
  const percent = usage.context.percent
  await update($, telemetry, t => ({
    ...t,
    contextPercent: percent ?? null,
    fiveHour: five === undefined ? null : five.percentUsed,
    weekly: week === undefined ? null : week.percentUsed,
    fiveHourResetsAt: resetMs(five?.resetsAt),
    weeklyResetsAt: resetMs(week?.resetsAt),
  }), { lasts: 'transcript' })
  if (allowVialWarn && percent !== undefined && percent !== null && percent >= HIGH_VIAL_PERCENT) {
    const now = await clockNow($)
    if (now - lastVialWarnAt >= HIGH_VIAL_COOLDOWN_MS) {
      lastVialWarnAt = now
      await update($, lead, l => ({
        ...l,
        clawd: cueActor(l.clawd, 'worry', false, now),
        activity: bumpActivity(l),
      }))
    }
  }
}

/**
 * The footer's turns and steps for the whole conversation. Figures kept with it (lasts) come
 * back on a resume; one kept by an older build, or none, gets its turns from the transcript's
 * user prompts and its steps from the tool calls its rows hold (those since the last
 * compaction). Tokens are not in the rows: they count on from what was kept.
 */
async function seedFromTranscript($: EngineInterface): Promise<void> {
  const [turns, rows] = await Promise.all([$.session.turns(), $.session.messages()])
  const steps = rows.reduce((sum, row) => sum + row.toolUses.length, 0)
  await update(
    $,
    telemetry,
    t => (turns <= t.turns && steps <= t.steps ? t : { ...t, turns: Math.max(t.turns, turns), steps: Math.max(t.steps, steps) }),
    { lasts: 'transcript' },
  )
}

function isRimTone(value: unknown): value is RimTone {
  return typeof value === 'string' && (RIM_TONES as readonly string[]).includes(value)
}

function auraOf(value: unknown): number {
  const checked = typeof value === 'number' ? sanitize('aura', value) : undefined

  return checked?.valid ? (checked.value as number) : DEFAULT_AURA
}

/** A stored motion level; the older switch's true and false read as ultra and off. */
function motionOf(value: unknown): MotionLevel {
  const checked = sanitize('motion', value)

  return checked.valid ? (checked.value as MotionLevel) : (SETTINGS_SCHEMA.motion.default as MotionLevel)
}

function fpsOf(value: unknown): FrameRate {
  const checked = sanitize('fps', value)

  return checked.valid ? (checked.value as FrameRate) : (SETTINGS_SCHEMA.fps.default as FrameRate)
}

/** Whether the shader draws at this level: below standard the glow stands still, as an SVG. */
function shaderDraws(motion: MotionLevel): boolean {
  return motion === 'standard' || motion === 'ultra'
}

/**
 * The glow's settings as apply() last set them, for the Backdrop and the band. Module state:
 * a reload runs session.start, and apply() with it, again.
 */
let glowSettings: { motion: MotionLevel; fps: FrameRate; rimTone: RimTone; aura: number; ripples: RippleMode } = {
  motion: 'ultra',
  fps: '30',
  rimTone: 'default',
  aura: DEFAULT_AURA,
  ripples: 'home',
}

/** The wallpaper the Backdrop draws, as apply() last read it; undefined for none. */
let wallSvg: string | undefined
let wallSet: WallSettings = wallSettings()
/** The composed wallpaper scene, kept while its inputs stand: it is a long string to build. */
let wallScene: { key: string; svg: string | undefined } | undefined

function isRipple(value: unknown): value is RippleMode {
  return typeof value === 'string' && (RIPPLE_MODES as readonly string[]).includes(value)
}

/** The mode the current look pins, for the pets' ink; undefined while the look follows the app. */
let pinnedScheme: 'dark' | 'light' | undefined

/** The whole look apply() last built, which dresses another mod's backdrop. */
let lastLook: ThemeSetArgs | undefined

/** The look the stored settings make now, without setting it. */
async function lookNow($: EngineInterface): Promise<ThemeSetArgs> {
  const [stored, storedMotion, storedGlass, storedBlur, storedSound, storedAccent, storedCorner, storedTool, storedBubble] = await Promise.all([
    $.store.get(STORE_LOOK), $.store.get(STORE_MOTION), $.store.get(STORE_GLASS), $.store.get(STORE_BLUR),
    $.store.get(STORE_SOUND), $.store.get(STORE_ACCENT), $.store.get(STORE_CORNER), $.store.get(STORE_SOUND_TOOL),
    $.store.get(STORE_BUBBLE),
  ])
  const storedWall = await $.store.get(STORE_WALL_SVG)

  return buildLook(isLook(stored) ? stored : DEFAULT_LOOK, {
    motion: motionOf(storedMotion) !== 'off',
    glass: glassOf(storedGlass),
    blur: blurOf(storedBlur),
    sound: storedSound === true,
    soundTool: storedTool === true,
    accent: isAccent(storedAccent) ? storedAccent : DEFAULT_ACCENT,
    corner: isCorner(storedCorner) ? storedCorner : DEFAULT_CORNER,
    bubble: isBubble(storedBubble) ? storedBubble : DEFAULT_BUBBLE,
    wall: typeof storedWall === 'string',
  }).look
}

/**
 * After a Facet change, has the other mod show its scene again, for this session, so the new
 * look dresses it. A command queues and runs once the session is idle, so this asks and does
 * not wait. Where the mod is gone, or the scene is no choice (a show), Facet's own stands.
 */
async function replayOutside($: EngineInterface, outside: ExternalBackdrop, own: ThemeSetArgs): Promise<boolean> {
  const args = replayArgs(outside.scene)
  const listed = args !== undefined && (await $.command.list().catch(() => [])).some(one => one.name === 'custom-theme')
  const ownAgain = async () => {
    await update($, externalBackdrop, () => null)
    await $.theme.set(own)
  }
  if (listed) {
    void $.command.run({ command: 'custom-theme', args }).catch(() => ownAgain().catch(() => undefined))

    return true
  }
  await ownAgain()

  return false
}

/** Steps once per error, finished turn or question, which the shader plays as a fading pulse. */
let pulse: Pulse = { n: 0, kind: 0 }

/** A new pulse for the backdrop, and a redraw so the shader hears of it. */
function firePulse($: EngineInterface, kind: number): void {
  // Below ultra the decorative waves stay out: no surge as a reply starts, and a long task's
  // finish is a plain done. The error, done and ask glows say something, so they stay.
  if (glowSettings.motion !== 'ultra') {
    if (kind === PULSE_KINDS.start) return
    if (kind === PULSE_KINDS.longDone) kind = PULSE_KINDS.done
  }
  pulse = { n: pulse.n + 1, kind }
  $.ui.invalidate('ui.render')
}

function isLook(value: unknown): value is LookName {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LOOKS, value)
}

/** Idle time before the companions doze, by day and in the quiet hours (pets.js keeps the same). */
const DOZE_DAY_MS = 180_000
const DOZE_NIGHT_MS = 120_000

/** Dozing comes sooner in the 23:00–05:00 quiet hours, as Prism's (pets.js keeps the same rule). */
function prismDozeMs(hour = new Date().getHours()): number {
  return hour >= 23 || hour < 5 ? DOZE_NIGHT_MS : DOZE_DAY_MS
}

type LookCache = { look: ThemeSetArgs; scene: Palette; glow: typeof glowSettings }

function isLookCache(value: unknown): value is LookCache {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Partial<LookCache>

  return typeof v.look === 'object' && v.look !== null && (v.scene === 'obsidian' || v.scene === 'warm')
    && typeof v.glow === 'object' && v.glow !== null
}

/** Restore the last submitted look before session.start reads the current preferences. */
async function applyCached($: EngineInterface, cached: unknown): Promise<LookCache | undefined> {
  if (!isLookCache(cached)) return undefined
  try {
    const glow = cached.glow
    glowSettings = {
      motion: motionOf(glow.motion),
      fps: fpsOf(glow.fps),
      rimTone: isRimTone(glow.rimTone) ? glow.rimTone : 'default',
      aura: auraOf(glow.aura),
      ripples: isRipple(glow.ripples) ? glow.ripples : 'home',
    }
    await update($, palette, () => cached.scene)
    await $.theme.set(cached.look)

    return cached
  } catch {
    return undefined
  }
}

async function apply($: EngineInterface, restoreCache = false): Promise<string> {
  setLang(await chosenLang($))
  const cacheRead = $.store.get(STORE_LOOK_CACHE).catch(() => undefined)
  // Another mod's backdrop stands: Facet dresses it and sets no theme of its own over it.
  const outside = await read($, externalBackdrop)
  const restored = restoreCache && outside === null ? await applyCached($, await cacheRead) : undefined
  const [stored, storedMotion, storedGlass, storedBlur, storedSound, storedRim, storedAura, cached, storedAccent, storedCorner, storedTool, storedBubble, storedRipple, storedWall, storedWallSet, storedFps] =
    await Promise.all([
      $.store.get(STORE_LOOK), $.store.get(STORE_MOTION), $.store.get(STORE_GLASS), $.store.get(STORE_BLUR),
      $.store.get(STORE_SOUND), $.store.get(STORE_RIM), $.store.get(STORE_AURA), cacheRead,
      $.store.get(STORE_ACCENT), $.store.get(STORE_CORNER), $.store.get(STORE_SOUND_TOOL), $.store.get(STORE_BUBBLE),
      $.store.get(STORE_RIPPLE), $.store.get(STORE_WALL_SVG), $.store.get(STORE_WALL), $.store.get(STORE_FPS),
    ])
  const name: LookName = isLook(stored) ? stored : DEFAULT_LOOK
  const level = motionOf(storedMotion)
  const motion = level !== 'off'
  const glass = glassOf(storedGlass)
  const blur = blurOf(storedBlur)
  const sound = storedSound === true
  glowSettings = {
    motion: level,
    fps: fpsOf(storedFps),
    rimTone: isRimTone(storedRim) ? storedRim : 'default',
    aura: auraOf(storedAura),
    ripples: isRipple(storedRipple) ? storedRipple : 'home',
  }
  wallSvg = typeof storedWall === 'string' ? storedWall : undefined
  wallSet = wallSettings(typeof storedWallSet === 'object' ? (storedWallSet as Partial<WallSettings>) : null)
  const accent = isAccent(storedAccent) ? storedAccent : DEFAULT_ACCENT
  const corner = isCorner(storedCorner) ? storedCorner : DEFAULT_CORNER
  const soundTool = storedTool === true
  const bubble = isBubble(storedBubble) ? storedBubble : DEFAULT_BUBBLE
  const { look, problems } = buildLook(name, { motion, glass, blur, sound, soundTool, accent, corner, bubble, wall: wallSvg !== undefined })
  const entry = LOOKS[name]
  pinnedScheme = entry.dark === undefined ? 'light' : entry.light === undefined ? 'dark' : undefined
  const scene = LOOKS[name].scene
  if (restored?.scene !== scene) await update($, palette, () => scene)
  const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

  if (unpainted !== undefined) {
    $.ui.log(unpainted)
  }
  let set: { isDrawn: boolean; reason?: string } = { isDrawn: false, reason: 'not attached' }
  let applied: ThemeSetArgs = look
  lastLook = look
  let dressing = false

  const sameLook = restored !== undefined && JSON.stringify(look) === JSON.stringify(restored.look)
  if (outside !== null) {
    // At a start the other mod sets its own, which the hook below dresses; after a change,
    // ask it to show its scene again.
    dressing = restoreCache || (await replayOutside($, outside, look))
    if (dressing) set = { isDrawn: true }
  } else if (!sameLook) {
    try {
      set = await $.theme.set(look)
    } catch (error) {
      // An older build may not take `sound` or `style`: drop the sound, then the style.
      $.ui.log(String(error))
      const { sound: _sound, ...quiet } = look
      applied = quiet

      try {
        set = await $.theme.set(quiet)
      } catch (again) {
        $.ui.log(String(again))
        const { style: _style, ...plain } = quiet
        applied = plain
        set = await $.theme.set(plain)
      }
    }
  }
  const storedParts = await $.store.get(STORE_PARTS)
  const previousParts = isParts(storedParts) ? storedParts : {}
  await update($, parts, () => ({ ...DEFAULT_PARTS, ...previousParts, pet: resolvePetMode(previousParts.pet ?? DEFAULT_PET_MODE) }))
  // Keep what stands for the next session's first moment; write only when it changed.
  const keep: LookCache = { look: applied, scene, glow: glowSettings }
  if (!dressing && (!isLookCache(cached) || JSON.stringify(cached) !== JSON.stringify(keep))) {
    await $.store.set(STORE_LOOK_CACHE, keep).catch(() => undefined)
  }
  // Not drawn yet is the usual case at session.start: the mod loads before the desktop attaches,
  // and a theme once set stands for the session, so the app draws it when it attaches. Say
  // nothing then. The status line belongs to the stats row (hud-row.tsx), so never touch it.
  if (!set.isDrawn && !/attach/i.test(set.reason ?? '')) {
    $.ui.log(`Facet: ${set.reason}`)
  }
  // The backdrop and the band read glowSettings outside engine state.
  if (!sameLook || JSON.stringify(restored?.glow) !== JSON.stringify(glowSettings)) {
    $.ui.invalidate('ui.render')
  }

  const over = dressing && outside !== null ? tr(' · over {plugin}: {scene}', { plugin: outside.plugin, scene: outside.scene }) : ''

  return `${LOOKS[name].label}${motion ? tr(' · motion {level} · glass {glass}% · blur {blur}', { level, glass, blur }) : tr(' (still)')}${sound ? tr(' · chimes') : ''}${over}`
}

/** The wallpaper scene for a Backdrop name, composed once per wallpaper, settings and palette. */
async function wallSceneSvg($: EngineInterface, name: string): Promise<string | undefined> {
  const tone = await read($, palette)
  const key = `${name}|${tone}|${wallSvg?.length ?? 0}|${JSON.stringify(wallSet)}`
  if (wallScene?.key !== key) {
    wallScene = { key, svg: sceneSvg(name, { svg: wallSvg, settings: wallSet, palette: tone }) }
  }

  return wallScene.svg
}

/** Strips one pair of matching quotes round a typed path. */
function unquote(text: string): string {
  return /^(["']).*\1$/.test(text) ? text.slice(1, -1) : text
}

/**
 * /facet wallpaper: a vector SVG made by tools/vectorize_wallpaper.py from the person's own
 * picture, kept in this mod's store; `off` drops it; opacity, blur, dim and scrim tune it.
 */
async function wallpaperCommand($: EngineInterface, rest: string): Promise<string> {
  const [word = '', value = ''] = rest.toLowerCase().split(/\s+/)
  const tool = `${$.plugin.root}/tools/vectorize_wallpaper.py`
  const how = tr('A wallpaper is a vector SVG made from your picture: python -I "{tool}" "<picture>" "<out.svg>", then /facet wallpaper "<out.svg>".', { tool })

  if (rest === '') {
    return `${tr('Usage: {syntax}', { syntax: '/facet wallpaper <file.svg>|off|opacity|blur|dim|scrim <n>' })} ${how}`
  }
  if (word === 'off') {
    await $.store.delete(STORE_WALL_SVG)

    return tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('wallpaper'), value: tr('off') })
  }
  if (Object.hasOwn(WALL_RANGES, word)) {
    const n = settingFromCommand(word, value)
    if (n === undefined) {
      const r = WALL_RANGES[word as keyof typeof WALL_RANGES]
      const unit = word === 'blur' ? 'px' : '%'
      const scale = word === 'blur' ? 1 : 100

      return tr('Usage: {syntax}', { syntax: `/facet wallpaper ${word} <${r.min * scale}-${r.max * scale}> (${unit})` })
    }
    const kept = await $.store.get(STORE_WALL)
    const next = wallSettings({ ...(typeof kept === 'object' && kept !== null ? (kept as Partial<WallSettings>) : {}), [word]: n })
    await $.store.set(STORE_WALL, next)

    return tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('wallpaper'), value: `${word} ${value}` })
  }
  const path = unquote(rest)
  if (!/\.svg$/i.test(path)) {
    return tr('Facet takes a vector SVG, not a picture. {how}', { how })
  }
  let text: string
  try {
    text = String(await $.fs.read(path))
  } catch (error) {
    return tr('Facet could not read {path}: {error}', { path, error: String(error) })
  }
  if (text.length > WALL_SOURCE_LIMIT || parseWallpaper(text) === undefined) {
    return tr("Facet can't use {path} as a wallpaper: it must be the vectorizer's SVG, under {limit} characters. {how}", { path, limit: WALL_SOURCE_LIMIT, how })
  }
  await $.store.set(STORE_WALL_SVG, text)

  return tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('wallpaper'), value: tr('on') })
}

// ── The plugin's own settings page (userConfig) ──────────────────────────────
// Desktop draws the manifest's userConfig as Settings → Plugins → Facet → Settings and saves
// it for new sessions; /config lists the same fields as rows. The store stays what the rest of
// Facet reads; the page is kept in step with it both ways.

type PageRow = { key: string; value: unknown }

/** Facet's rows on its settings page, by field; empty where this build lists none. */
async function settingsPageRows($: EngineInterface): Promise<Map<SettingKey, PageRow>> {
  const rows = await $.config.list().catch(() => [])
  const out = new Map<SettingKey, PageRow>()

  for (const row of rows) {
    const owner = row.provider.plugin

    if (owner !== 'facet' && !owner.startsWith('facet@')) continue
    const field = row.key.slice(row.key.lastIndexOf('.') + 1) as SettingKey

    if (CONFIG_KEYS.includes(field)) out.set(field, { key: row.key, value: row.value })
  }
  return out
}

/** Every setting as the store holds it (the switches in the stored parts). */
async function storedSettings($: EngineInterface): Promise<Settings> {
  const keys = SETTINGS_KEYS.filter(key => key !== 'pet' && !PART_KEYS.includes(key))
  const values = await Promise.all(keys.map(key => $.store.get(key).catch(() => undefined)))
  const stored: Record<string, unknown> = {}

  keys.forEach((key, i) => { stored[key] = values[i] })
  return settingsFrom(stored, await $.store.get(STORE_PARTS).catch(() => undefined))
}

/** Writes settings into the store: each in its own key, the switches merged into the stored parts. */
async function storeSettings($: EngineInterface, patch: Partial<Settings>): Promise<void> {
  const switches: Partial<Record<SettingKey, SettingValue>> = {}

  for (const [key, value] of Object.entries(patch) as [SettingKey, SettingValue][]) {
    if (PART_KEYS.includes(key)) switches[key] = value
    else if (key !== 'pet') await $.store.set(key, value)
  }
  if (Object.keys(switches).length > 0) {
    const storedParts = await $.store.get(STORE_PARTS)
    const previous = isParts(storedParts) ? storedParts : {}

    await $.store.set(STORE_PARTS, { ...DEFAULT_PARTS, ...previous, ...switches })
  }
}

/**
 * Writes the store's settings to the settings page where a row differs. Resolves whether every
 * row now matches (a refused or failed write leaves it false, and says why in the log).
 */
export async function writeSettingsPage($: EngineInterface): Promise<boolean> {
  const rows = await settingsPageRows($)
  const settings = await storedSettings($)
  const seen: Record<string, unknown> = {}
  let allWritten = true

  for (const [field, row] of rows) {
    seen[field] = row.value
    if (row.value === settings[field]) continue
    const result = await $.config.set({ key: row.key, value: settings[field] }).catch((error: unknown) => ({ deny: String(error) }))

    if (result.deny === undefined) {
      seen[field] = settings[field]
    } else {
      allWritten = false
      $.ui.log(`Facet: settings page kept its ${field}: ${result.deny}`)
    }
  }
  // What the page now holds: a refused row keeps its old value, so it never reads as saved there.
  if (rows.size > 0) await $.store.set(STORE_PAGE_SEEN, seen)
  return allWritten
}

/**
 * Copies into the store what was saved on the settings page since Facet last saw it: a row that
 * differs from that snapshot. A partial first fill also records the values it saw, so one
 * refused row does not prevent changes to the rest of the page from being read.
 * Resolves whether the store changed.
 */
async function pullSettingsPage($: EngineInterface): Promise<boolean> {
  const sync = await $.store.get(STORE_PAGE_SYNCED).catch(() => undefined)
  if (sync !== true && sync !== 'partial') return false
  const snapshot = await $.store.get(STORE_PAGE_SEEN).catch(() => undefined)
  const hasSnapshot = typeof snapshot === 'object' && snapshot !== null
  const rows = await settingsPageRows($)

  if (rows.size === 0) return false
  const stored = await storedSettings($)
  const seen: Record<string, unknown> = hasSnapshot ? { ...snapshot } : { ...stored }
  const saved: Record<string, unknown> = {}

  for (const [field, row] of rows) {
    if (row.value !== seen[field]) saved[field] = row.value
    seen[field] = row.value
  }
  const page = pageSettings(saved)
  const changed = changedKeys(page, stored)

  if (changed.length > 0) await storeSettings($, Object.fromEntries(changed.map(key => [key, page[key]])))
  if (Object.keys(saved).length > 0 || !hasSnapshot) await $.store.set(STORE_PAGE_SEEN, seen)
  return changed.length > 0
}

/**
 * At session.start, read page edits before retrying an incomplete first fill. The first
 * snapshot records the page's defaults, so only edits made after it can override the store.
 */
async function syncSettingsPage($: EngineInterface): Promise<boolean> {
  const changed = await pullSettingsPage($)
  if ((await $.store.get(STORE_PAGE_SYNCED).catch(() => undefined)) !== true) {
    if ((await settingsPageRows($)).size > 0) {
      const filled = await writeSettingsPage($)
      await $.store.set(STORE_PAGE_SYNCED, filled ? true : 'partial')
    }
  }
  return changed
}

/**
 * In a running session: the page reads what was just saved there, so Facet follows it without a
 * new session. Run before /facet's own change or a pane press, and when a prompt is sent or the settings pane opens.
 * Resolves whether anything changed (the look is then applied again).
 */
export async function followSettingsPage($: EngineInterface): Promise<boolean> {
  if (!(await pullSettingsPage($).catch(() => false))) return false
  // Never throws: it runs in prompt.submit and ui.open, where a throw would hold the person up.
  await apply($).catch((error: unknown) => $.ui.log(`Facet: ${String(error)}`))
  return true
}

async function playSlashTheater($: EngineInterface, cmd: string, now: number): Promise<boolean> {
  const spec = SLASH_THEATER[cmd]
  if (spec === undefined) return false
  await update($, lead, l => ({
    clawd: cueActor(l.clawd, spec.clawd, false, now),
    cat: cueActor(l.cat, spec.cat, spec.catMirror === true, now),
    activity: bumpActivity(l),
  }))
  return true
}

/** /facet, then the settings page brought in step with what it changed: what the command's hook runs. */
export async function facetCommand($: EngineInterface, args: string): Promise<{ text: string }> {
  // What was saved on the page comes in first, so the write-back below never undoes it.
  await followSettingsPage($)
  const result = await runFacetCommand($, args)

  await writeSettingsPage($).catch(() => false)
  return result
}

/**
 * /facet's own work, the store and the look alone. The settings pane runs it for each command
 * of a batch (see panes.tsx), then writes the settings page once.
 */
export async function runFacetCommand($: EngineInterface, args: string): Promise<{ text: string }> {
  const [first = '', second = '', third = ''] = args.trim().toLowerCase().split(/\s+/)
  setLang(await chosenLang($))

  if (first === '' || first === 'help') {
    const current = await $.store.get(STORE_LOOK)
    const list = (Object.entries(LOOKS) as [LookName, (typeof LOOKS)[LookName]][])
      .map(([key, look]) => `  ${key === current ? '●' : '○'} ${key} — ${look.label}`)
      .join('\n')

    return { text: `${tr('Facet looks:')}\n${list}\n\n/facet <look> · /facet lang auto|zh-cn|zh-tw|ja|en · /facet usage | settings | about · /facet motion off|subtle|standard|ultra · /facet fps 30|60 · /facet hud|pets|spinner|fold|toolrows|menu|sound on|off · /facet pets duo|shard · /facet glass <10-90> · /facet blur <0-64> · /facet rim default|warm|cobalt|iris|amber|mono · /facet aura <0-100> · /facet accent follow|cobalt|iris|amber|mono · /facet corner sharp|balanced|soft · /facet bubble classic|prism|aura · /facet ripple off|home|on · /facet wallpaper <file.svg>|off · /facet sound tool on|off` }
  }
  if (first === 'usage') {
    const now = await clockNow($)
    await update($, lead, l => ({
      clawd: cueActor(l.clawd, 'gaze', false, now),
      cat: cueActor(l.cat, 'gaze', false, now),
      activity: bumpActivity(l),
    }))
    await $.ui.open({ id: USAGE_PANE, title: tr(USAGE_TITLE) })
    return { text: tr('Facet: opened usage pane.') }
  }
  if (first === 'settings') {
    await $.ui.open({ id: SETTINGS_PANE, title: tr(SETTINGS_TITLE) })
    return { text: tr('Facet: opened settings pane.') }
  }
  if (first === 'about') {
    return { text: tr(ABOUT) }
  }
  if (first === 'lang' || first === 'language') {
    const checked = sanitize('lang', second)

    if (second === '' || !checked.valid) {
      return { text: tr('Usage: {syntax}', { syntax: '/facet lang auto|zh-cn|zh-tw|ja|en' }) }
    }
    await $.store.set(STORE_LANG, checked.value)
    const shown = setLang(checked.value)
    $.ui.invalidate('ui.render')
    const name = checked.value === 'auto' ? `${tr('自动')} · ${LANG_NAMES[shown]}` : LANG_NAMES[shown]

    return { text: tr('Facet: language set to {name}', { name }) }
  }
  if (first === 'motion') {
    const checked = sanitize('motion', second)

    if (second === '' || !checked.valid) {
      return { text: tr('Usage: {syntax}', { syntax: tr('/facet motion off|subtle|standard|ultra (on is ultra)') }) }
    }
    await $.store.set(STORE_MOTION, checked.value)

    return { text: tr('Facet: {status}', { status: await apply($) }) }
  }
  if (first === 'fps') {
    const checked = sanitize('fps', second)

    if (second === '' || !checked.valid) {
      return { text: tr('Usage: {syntax}', { syntax: '/facet fps 30|60' }) }
    }
    await $.store.set(STORE_FPS, checked.value)
    await apply($)
    $.ui.invalidate('ui.render')

    return { text: tr('Facet: backdrop at up to {fps} fps', { fps: checked.value }) }
  }
  if (first === 'menu') {
    if (second !== 'on' && second !== 'off') {
      return { text: tr('Usage: {syntax}', { syntax: '/facet menu on|off' }) }
    }
    await $.store.set(STORE_MENU, second === 'on')

    return { text: tr('Facet: {what} {value}', { what: tr('right-click entries'), value: tr(second) }) }
  }
  if (first === 'pets' && (second === 'duo' || second === 'shard' || second === 'prism' || second === 'clawd')) {
    const pet = resolvePetMode(second)
    const shown: Parts = { ...(await read($, parts)), pets: true, pet }
    await $.store.set(STORE_PARTS, shown)
    await update($, parts, () => shown)

    return { text: tr('Facet: {what} {value}', { what: tr('pets'), value: pet }) }
  }
  if (first === 'hud' || first === 'pets' || first === 'spinner' || first === 'fold' || first === 'toolrows') {
    if (second !== 'on' && second !== 'off') {
      return { text: tr('Usage: {syntax}', { syntax: `/facet ${first} on|off` }) }
    }
    const shown: Parts = { ...DEFAULT_PARTS, ...(await read($, parts)), [first]: second === 'on' }
    await $.store.set(STORE_PARTS, shown)
    await update($, parts, () => shown)

    return { text: tr('Facet: {what} {value}', { what: tr(first), value: tr(second) }) }
  }
  if (first === 'sound' && second === 'tool') {
    if (third !== 'on' && third !== 'off') {
      return { text: tr('Usage: {syntax}', { syntax: tr('/facet sound tool on|off — a very soft tick as a tool starts, with the chimes on.') }) }
    }
    await $.store.set(STORE_SOUND_TOOL, third === 'on')

    return { text: tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('tool cue'), value: tr(third) }) }
  }
  if (first === 'accent') {
    if (!isAccent(second)) {
      return { text: tr('Usage: {syntax}', { syntax: tr("/facet accent <{list}> — the accent colour of the whole look (follow keeps the look's own).", { list: Object.keys(ACCENT_TONES).join('|') }) }) }
    }
    await $.store.set(STORE_ACCENT, second)

    return { text: tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('accent'), value: second }) }
  }
  if (first === 'ripple') {
    if (!isRipple(second)) {
      return { text: tr('Usage: {syntax}', { syntax: tr("/facet ripple <{list}> — where a press ripples the backdrop: nowhere, on an empty conversation (Prism's default), or everywhere.", { list: RIPPLE_MODES.join('|') }) }) }
    }
    await $.store.set(STORE_RIPPLE, second)

    return { text: tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('ripple'), value: second }) }
  }
  if (first === 'wallpaper') {
    return { text: await wallpaperCommand($, args.trim().slice('wallpaper'.length).trim()) }
  }
  if (first === 'bubble') {
    if (!isBubble(second)) {
      return { text: tr('Usage: {syntax}', { syntax: tr('/facet bubble <{list}> — your message bubbles: classic smoked glass, a prism edge, or an accent aura.', { list: BUBBLE_STYLES.join('|') }) }) }
    }
    await $.store.set(STORE_BUBBLE, second)

    return { text: tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('bubble'), value: second }) }
  }
  if (first === 'corner') {
    if (!isCorner(second)) {
      return { text: tr('Usage: {syntax}', { syntax: tr('/facet corner <{list}> — how round your message bubbles and the tool rows are.', { list: Object.keys(CORNER_PRESETS).join('|') }) }) }
    }
    await $.store.set(STORE_CORNER, second)

    return { text: tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('corner'), value: second }) }
  }
  if (first === 'sound') {
    if (second !== 'on' && second !== 'off') {
      return { text: tr('Usage: {syntax}', { syntax: tr('/facet sound on|off — quiet crystal chimes; the app plays them once its speaker is on.') }) }
    }
    await $.store.set(STORE_SOUND, second === 'on')

    return { text: tr('Facet: {status}', { status: await apply($) }) }
  }
  if (first === 'glass') {
    const percent = Number(second.replace('%', ''))

    if (second === '' || !Number.isInteger(percent) || percent < GLASS_MIN || percent > GLASS_MAX) {
      return {
        text: tr('Usage: {syntax}', { syntax: tr('/facet glass <{min}-{max}> — how opaque the sidebar and panels are over the glow (default {default}; lower shows more glow).', { min: GLASS_MIN, max: GLASS_MAX, default: DEFAULT_GLASS }) }),
      }
    }
    await $.store.set(STORE_GLASS, percent)

    return { text: tr('Facet: {status}', { status: await apply($) }) }
  }
  if (first === 'blur') {
    const points = Number(second)

    if (second === '' || !Number.isInteger(points) || points < BLUR_MIN || points > BLUR_MAX) {
      return {
        text: tr('Usage: {syntax}', { syntax: tr('/facet blur <{min}-{max}> — how far the glow blurs behind the sidebar and panels, in points (default {default}).', { min: BLUR_MIN, max: BLUR_MAX, default: DEFAULT_BLUR }) }),
      }
    }
    await $.store.set(STORE_BLUR, points)

    return { text: tr('Facet: {status}', { status: await apply($) }) }
  }
  if (first === 'rim') {
    if (!isRimTone(second)) {
      return { text: tr('Usage: {syntax}', { syntax: tr('/facet rim <{list}> — the colour of the light round the message box.', { list: RIM_TONES.join('|') }) }) }
    }
    await $.store.set(STORE_RIM, second)

    return { text: tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('rim'), value: second }) }
  }
  if (first === 'aura') {
    const percent = Number(second.replace('%', ''))

    if (second === '' || !Number.isInteger(percent) || percent < 0 || percent > 100) {
      return { text: tr('Usage: {syntax}', { syntax: tr('/facet aura <0-100> — how strong the backdrop glow is (default {default}; 0 leaves the page plain).', { default: DEFAULT_AURA }) }) }
    }
    await $.store.set(STORE_AURA, percent)

    return { text: tr('Facet: {status} · {what} {value}', { status: await apply($), what: tr('aura'), value: `${percent}%` }) }
  }
  if (!isLook(first)) {
    return { text: tr('Unknown look "{name}". Try: {list}', { name: first, list: Object.keys(LOOKS).join(', ') }) }
  }
  await $.store.set(STORE_LOOK, first)

  return { text: tr('Facet: {status}', { status: await apply($) }) }
}

let bgToolCalls = 0
let lastWaitingBg = false

async function syncWaitingBg($: EngineInterface): Promise<void> {
  const agents = await $.agent.list().catch(() => [])
  const hasRunningAgent = Array.isArray(agents) && agents.some(a => a.status === 'running')
  const next = bgToolCalls > 0 || hasRunningAgent
  if (next !== lastWaitingBg) {
    lastWaitingBg = next
    await update($, waitingBg, () => next)
    $.ui.invalidate('ui.render')
  }
}

export const register: Register = (on, options) => {
  // The first frame is drawn in the settings page's language; apply() reads the store's after.
  pageLang = options.lang
  setLang(pageLang)
  // Parts kept in files of their own: the stats row under the message box, the transcript.
  registerHudRow(on, options)
  registerTranscript(on, options)
  registerPanes(on, options)

  let lastTypeAt = -1000
  let lastSubmitAt = -10_000
  let lastSlashAt = -10_000
  let lastModel: string | undefined
  let lastEffort: string | undefined

  // Beside a backdrop mod: its set keeps its backdrop, glass and mode, and takes Facet's colors,
  // style and sound; Facet then sets nothing over it until that mod clears.
  on('theme.set', async ($, e, next) => {
    const by = next.origin.plugin
    if (!BACKDROP_PLUGINS.includes(by) || e.backdrop === undefined) {
      return next(e)
    }
    // A fault of Facet's must never cost the other mod its theme: then it passes undressed.
    let dressed = e
    try {
      const scene = sceneOf(e.backdrop)
      if (scene !== undefined) {
          await update($, externalBackdrop, () => ({ plugin: by, scene }))
      }
      dressed = dressBackdrop(e, lastLook ?? (await lookNow($)))
    } catch (error) {
      $.ui.log(`Facet: left ${by}'s theme undressed (${String(error)})`)
    }

    return next(dressed)
  })
  on('theme.clear', async ($, e, next) => {
    if (!BACKDROP_PLUGINS.includes(next.origin.plugin)) {
      return next(e)
    }
    const cleared = await next(e)
    // Their backdrop is gone: Facet's own prism backdrop and look again.
    try {
      await update($, externalBackdrop, () => null)
      await apply($)
    } catch (error) {
      $.ui.log(`Facet: could not set its own look again (${String(error)})`)
    }

    return cleared
  })

  // The engine pushes its figures after each main-thread turn and whenever a rate-limit
  // window moves a point, a compaction included: the footer takes them as they come.
  on('session.measure', async ($, e, next) => {
    const echoed = await next(e)
    if (e.changed.includes('context') || e.changed.includes('rateLimits')) {
      await takeUsage($, e, e.changed.includes('context')).catch(() => undefined)
    }

    return echoed
  })

  on('session.start', async ($, e, next) => {
    await update($, homeScreen, () => true)
    // Submit the theme before command registration and telemetry refresh.
    await apply($, true)
    await $.command.register({
      name: 'facet',
      description: `Facet theme (Obsidian Prism port): obsidian | warm | obsidian-dark | daylight-crystal | warm-charcoal | warm-alabaster | motion off|subtle|standard|ultra | fps 30|60 | hud|pets|spinner|fold|toolrows|menu|sound on|off | pets duo|shard | glass <10-90> | blur <0-64> | rim <tone> | aura <0-100> | accent <tone> | corner sharp|balanced|soft | bubble classic|prism|aura | ripple off|home|on | wallpaper <file.svg>|off | sound tool on|off | lang auto|zh-cn|zh-tw|ja|en | about`,
    })
    // The plugin's settings page: filled from the store the first time, read in after that.
    if (await syncSettingsPage($).catch(() => false)) await apply($)
    // The usage figures need nothing of the first frame: they come in once the session is up.
    void refreshUsage($, true).catch(() => undefined)
    // A conversation opened again: its turns and steps count from its start, not from this launch.
    void seedFromTranscript($).catch(() => undefined)

    return next(e)
  })

  // Typing in the composer: ? tilts Clawd, ! perks up with wow, normal typing animates write, and resets doze.
  on('prompt.change', async ($, e, next) => {
    if (e.origin.kind !== 'clear') {
      if ((await read($, phase)) === 'error') {
        await update($, phase, () => 'idle' as Phase)
      }
      const now = await clockNow($)
      const trimmed = e.text.trimEnd()
      if (trimmed !== '') {
        const tail = trimmed.slice(-16).slice(-4)
        if (/[?？]$/.test(tail)) {
          await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'tilt', false, now), activity: bumpActivity(l) }))
        } else if (/[!！]$/.test(tail)) {
          await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'wow', false, now), activity: bumpActivity(l) }))
        } else if ((await read($, phase)) !== 'working' && now - lastTypeAt >= 250) {
          lastTypeAt = now
          await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'typeWrite', false, now), activity: bumpActivity(l) }))
        } else {
          await update($, lead, l => ({ ...l, activity: bumpActivity(l) }))
        }
      } else {
        await update($, lead, l => ({ ...l, activity: bumpActivity(l) }))
      }
    }

    return next(e)
  })

  // Sending a prompt: play Prism's dual-pet slash theater or Clawd salute + Cat lookNod.
  on('prompt.submit', async ($, e, next) => {
    const now = await clockNow($)
    lastSubmitAt = now
    if ((await read($, phase)) === 'error') {
      await update($, phase, () => 'idle' as Phase)
    }
    // Settings saved on the plugin's settings page since the last look take effect now.
    await followSettingsPage($)
    const rawCmd = e.command?.name ?? (/^\/([a-z0-9-]+)/i.exec(e.text.trimStart())?.[1] ?? '')
    const cmd = rawCmd.toLowerCase()
    if (await playSlashTheater($, cmd, now)) {
      lastSlashAt = now
    } else {
      await update($, lead, l => ({
        clawd: cueActor(l.clawd, 'salute', false, now),
        cat: cueActor(l.cat, 'lookNod', false, now),
        activity: bumpActivity(l),
      }))
    }

    return next(e)
  })

  on('command.run', { command: /^(plan|goal|boost|teamwork|swarm|browser|compact|schedule|grill-me|learn)$/ }, async ($, e, next) => {
    const now = await clockNow($)
    if (now - lastSlashAt > 500 && (await playSlashTheater($, e.command.toLowerCase(), now))) {
      lastSlashAt = now
    }

    return next(e)
  })

  // Telemetry: turns, tool steps, tokens, cache hits, speed.
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      const now = await clockNow($)
      await update($, telemetry, t => ({ ...t, turns: t.turns + 1 }), { lasts: 'transcript' })
      await update($, phase, () => 'working' as Phase)
      // The conversation leaves the home screen: home-only ripples stop from here.
      await update($, homeScreen, () => false)
      // Prism's reply-start surge: a prismatic arc rising from the bottom.
      firePulse($, PULSE_KINDS.start)
      if (now - lastSubmitAt > 1500) {
        await update($, lead, l => ({ clawd: shift(l.clawd), cat: shift(l.cat), activity: bumpActivity(l) }))
      } else {
        await update($, lead, l => ({ ...l, activity: bumpActivity(l) }))
      }
    }

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const isBgWait = isBackgroundWaitTool(e.tool, 'input' in e ? e.input : undefined)
    await update($, telemetry, t => ({ ...t, steps: t.steps + 1 }), { lasts: 'transcript' })
    await update($, activeTools, n => n + 1)
    if (isBgWait) {
      bgToolCalls += 1
      await syncWaitingBg($)
    }

    try {
      const res = await next(e)
      const now = await clockNow($)
      if (res?.isError === true) {
        await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'toolError', false, now), activity: bumpActivity(l) }))
      } else if (FILE_EDIT_TOOLS.has(e.tool) && res?.deny === undefined) {
        await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'salute', false, now), activity: bumpActivity(l) }))
      }
      return res
    } finally {
      await update($, activeTools, n => Math.max(0, n - 1))
      if (isBgWait) {
        bgToolCalls = Math.max(0, bgToolCalls - 1)
        await syncWaitingBg($)
      }
    }
  })

  on('agent.spawn', async ($, e, next) => {
    const now = await clockNow($)
    await update($, lead, l => ({
      clawd: cueActor(l.clawd, 'gaze', false, now),
      cat: cueActor(l.cat, 'gaze', false, now),
      activity: bumpActivity(l),
    }))

    const res = await next(e)
    await syncWaitingBg($)
    return res
  })

  on('agent.report', async ($, e, next) => {
    const res = await next(e)
    await syncWaitingBg($)
    return res
  })

  on('session.compact', async ($, e, next) => {
    const startNow = await clockNow($)
    await update($, phase, () => 'compacting' as Phase)
    await update($, lead, l => ({
      clawd: shift(l.clawd, 'slashCompact', startNow),
      cat: { ...shift(l.cat, 'slashCompact', startNow), mirror: true },
      activity: bumpActivity(l),
    }))

    try {
      return await next(e)
    } finally {
      const endNow = await clockNow($)
      await update($, phase, p => (p === 'compacting' ? 'idle' : p))
      await update($, lead, l => ({
        clawd: shift(l.clawd, 'stretch', endNow),
        cat: shift(l.cat, 'wake', endNow),
        activity: bumpActivity(l),
      }))
    }
  })

  on('turn.step', async function* ($, e, next) {
    const startedAt = await $.clock.now()
    const isMain = e.agentId === undefined
    if (isMain) {
      const effortKey = e.effort === undefined ? undefined : String(e.effort).toLowerCase()
      const modelChanged = lastModel !== undefined && e.model !== lastModel
      const boostNow = effortKey !== undefined && HIGH_EFFORTS.has(effortKey) && effortKey !== lastEffort
      lastModel = e.model
      if (effortKey !== undefined) lastEffort = effortKey
      if (boostNow) {
        await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'slashBoost', false, startedAt), activity: bumpActivity(l) }))
      } else if (modelChanged) {
        await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'gaze', false, startedAt), activity: bumpActivity(l) }))
      }
    }
    const stream = next(e)
    let writing = false
    // The first chunk back: from here to the end is the time the output streamed.
    let firstAt: number | undefined
    try {
      for await (const chunk of stream) {
        if (firstAt === undefined) firstAt = await $.clock.now()
        // Clawd works as soon as the model writes anything but thinking: reply text, or a tool
        // call and its arguments (a file's whole text streams as these before the tool runs).
        const works = chunk.kind === 'tool' || chunk.kind === 'input' || (chunk.kind === 'text' && chunk.text !== '')
        if (isMain && chunk.kind === 'thinking' && writing) {
          writing = false
          await update($, prismWriting, () => false)
        } else if (isMain && !writing && works) {
          writing = true
          await update($, prismWriting, () => true)
        }
        yield chunk
      }
    } finally {
      if (writing) await update($, prismWriting, () => false)
    }
    const result = await stream.result
    const usage = result.usage

    if (usage !== null) {
      const endAt = await $.clock.now()
      const speed = isMain ? streamSpeed(usage.output_tokens, firstAt, endAt) : null
      const streamed = speed !== null && firstAt !== undefined ? endAt - firstAt : null
      // The usage pane's own books: main and subagents apart, so the split never jumps.
      await update($, usageBooks, books => addStep(books, isMain, usage, speed, streamed), { lasts: 'transcript' })
      const input = usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens
      await update($, telemetry, t => ({
        ...t,
        tokens: t.tokens + input + usage.output_tokens,
        cacheRead: t.cacheRead + usage.cache_read_input_tokens,
        cacheWrite: (t.cacheWrite ?? 0) + (isMain ? usage.cache_creation_input_tokens : 0),
        inputTotal: t.inputTotal + input,
        tps: speed ?? t.tps,
        ttft: isMain && firstAt !== undefined ? firstAt - startedAt : (t.ttft ?? null),
      }), { lasts: 'transcript' })
      if (isMain) {
        await refreshUsage($, true).catch(() => undefined)
      }
    }

    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    if (e.agentId === undefined) {
      const now = await clockNow($)
      const aborted = e.isAborted || e.reason === 'aborted'
      const failed = !aborted && (e.reason === 'error' || e.reason === 'refusal')
      await update($, phase, () => (failed ? 'error' : aborted ? 'idle' : 'done') as Phase)
      await update($, activeTools, () => 0)
      bgToolCalls = 0
      await syncWaitingBg($)
      if (aborted) {
        await update($, lead, l => ({
          clawd: shift(l.clawd, 'worry', now),
          cat: shift(l.cat, 'worry', now),
          activity: bumpActivity(l),
        }))
      } else if (failed) {
        await update($, lead, l => ({
          clawd: shift(l.clawd, 'error', now),
          cat: shift(l.cat, 'worry', now),
          activity: bumpActivity(l),
        }))
      } else {
        const endCue = (e.durationMs ?? 0) >= LONG_TASK_MS ? 'happy' : 'hop'
        await update($, lead, l => ({
          clawd: shift(l.clawd, endCue, now),
          cat: shift(l.cat, endCue, now),
          activity: bumpActivity(l),
        }))
      }
      // The backdrop's error or done pulse, which fades out by itself.
      // Error or done, or past LONG_TURN_MS the echo wave, which carries the done glow.
      firePulse($, finishKind({ failed, durationMs: e.durationMs }))
      await refreshUsage($, false).catch(() => undefined)
    }

    return result
  })

  on('turn.abort', async ($, e, next) => {
    const now = await clockNow($)
    await update($, phase, () => 'idle' as Phase)
    await update($, activeTools, () => 0)
    bgToolCalls = 0
    await syncWaitingBg($)
    await update($, lead, l => ({
      clawd: shift(l.clawd, 'worry', now),
      cat: shift(l.cat, 'worry', now),
      activity: bumpActivity(l),
    }))

    return next(e)
  })

  on('ui.open', async ($, e, next) => {
    if (e.id === USAGE_PANE) {
      const now = await clockNow($)
      await update($, lead, l => ({
        clawd: cueActor(l.clawd, 'gaze', false, now),
        cat: cueActor(l.cat, 'gaze', false, now),
        activity: bumpActivity(l),
      }))
    }
    // Opening the settings pane shows what was saved on the plugin's settings page meanwhile.
    // (Not on draw: a render hook only reads.)
    if (e.id === SETTINGS_PANE) await followSettingsPage($)

    return next(e)
  })

  on('ui.copy', async ($, e, next) => {
    const res = await next(e)
    if ('value' in res && res.value !== undefined && res.value.isCopied) {
      const now = await clockNow($)
      await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'codeCopied', false, now), activity: bumpActivity(l) }))
    }

    return res
  })

  // Backdrop pulse and companion curiosity for a question or approval prompt.
  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    const now = await clockNow($)
    firePulse($, PULSE_KINDS.ask)
    await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'tilt', false, now), activity: bumpActivity(l) }))

    return next(e)
  })

  // Prism's awaiting-decision glow (conv-aura.js) for every wait on the person, a tool's
  // permission prompt above all, not only a question: on the step into waiting, once.
  let lastStatus: string | undefined
  on('session.state', async ($, e, next) => {
    const echoed = await next(e)
    if (e.status === 'waiting' && lastStatus !== 'waiting' && e.waitingFor !== 'input needed') {
      const now = await clockNow($)
      firePulse($, PULSE_KINDS.ask)
      await update($, lead, l => ({ ...l, clawd: cueActor(l.clawd, 'tilt', false, now), activity: bumpActivity(l) }))
    }
    lastStatus = e.status

    return echoed
  })

  // Keep AbovePrompt free of any frosted card; only draw the static fallback rim when motion is off.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.hasSurvey || e.props.isCollapsed || shaderDraws(glowSettings.motion)) {
      return next(e)
    }
    const shown = await read($, parts)

    if (!shown.hud) {
      return next(e)
    }
    const tone = await read($, palette)
    const { Svg } = $.ui.resolve(e)

    return <Svg source={rimSvg(tone, e.props.isWorking)} alt="" height={4} />
  })

  // Render the pixel companions in a zero-width floating BesidePrompt anchor so they perch
  // directly on the composer top edge with zero frosted background card.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.floatColumns < 16 || e.props.floatRows < STAGE_MIN_ROWS) {
      return next(e)
    }
    const shown = await read($, parts)

    if (!shown.pets) {
      return next(e)
    }
    const state = await read($, phase)
    const isWorking = e.props.isWorking
    const tools = await read($, activeTools)
    const isCompacting = state === 'compacting'
    const isWriting = tools > 0 || (isWorking && (await read($, prismWriting)))
    const clawdBase: PetTouchProps['clawdBase'] = isCompacting
      ? 'compacting'
      : isWorking
        ? isWriting
          ? 'typing'
          : 'thinking'
        : state === 'error'
          ? 'angry'
          : 'rest'
    const catBase: CatBase = isCompacting || isWorking ? 'asleep' : 'rest'
    const leads = await read($, lead)
    const now = await clockNow($)
    const clawdLead = opening(leads.clawd, () => clawdBase === 'rest' || clawdBase === 'angry', now)
    const catLead = opening(leads.cat, kind => (kind === 'settle' ? catBase === 'asleep' : catBase === 'rest'), now)
    const dozeMs = prismDozeMs()
    const bounds = stageSize(Math.min(44, Math.floor(e.props.floatColumns - 2)), Math.min(STAGE_MAX_ROWS, e.props.floatRows))
    const stage = await read($, prismStage)
    const controls: PetTouchProps = {
      ...bounds,
      busy: isWorking || isCompacting,
      dozeMs,
      initial: stage,
      petMode: resolvePetMode(shown.pet),
      clawdBase,
      catBase,
      clawdLead,
      catLead,
      clawdNonce: leads.clawd.n,
      catNonce: leads.cat.n,
      clawdMirror: leads.clawd.at === leads.clawd.beat && leads.clawd.mirror === true,
      catMirror: leads.cat.at === leads.cat.beat && leads.cat.mirror === true,
      activityNonce: leads.activity ?? 0,
      // A Client's props hold no undefined: a look that follows the app leaves the ink dark.
      ...(pinnedScheme === undefined ? {} : { scheme: pinnedScheme }),
      palette: await read($, palette),
    }
    const { Box, Client } = $.ui.resolve(e)

    return (
      <Box width={0} height={0}>
        <Box
          key="facet-pets-float"
          position="absolute"
          anchor="above"
          right={2}
          bottom={0}
          width={bounds.columns}
          height={bounds.rows}
        >
          <Client key={STAGE_KEY} module="./pet-touch.tsx" props={controls} width={bounds.columns} height={bounds.rows} />
        </Box>
      </Box>
    )
  })

  on('ui.message', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.element !== STAGE_KEY || !e.module.endsWith('pet-touch.tsx')) {
      return next(e)
    }
    const data = e.data as { type?: unknown; frame?: unknown; cues?: { cat?: unknown; clawd?: unknown } } | null
    if (data?.type !== 'stage') return {}
    const { pets } = await read($, parts)
    if (!pets) return {}

    const frame = readStageFrame(data.frame)
    const cat = readStageCue(data.cues?.cat)
    const clawd = readStageCue(data.cues?.clawd)
    if (frame) await update($, prismStage, () => frame)
    if (cat || clawd) {
      const now = await clockNow($)
      await update($, lead, l => ({
        cat: cat ? applyStageCue(l.cat, cat, now) : l.cat,
        clawd: clawd ? applyStageCue(l.clawd, clawd, now) : l.clawd,
        activity: bumpActivity(l),
      }))
    }
    return {}
  })

  on('ui.fault', { component: 'BesidePrompt' }, ($, e, next) => {
    if (e.surface === 'desktop' && e.element === STAGE_KEY) {
      $.ui.log(`Facet ${e.element}: ${e.phase} — ${e.reason}`)
    }
    return next(e)
  })

  // The run indicator: Prism's turning crystal in place of the spinner's mark, only while
  // the row says "Working" (處理中). Thinking and named steps keep Claude's own animation.
  // Modified 2026-12-11.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (!showsCrystal(e.props.mode, e.props.message ?? e.props.word)) {
      return next(e)
    }
    if (e.surface !== 'desktop' || !(await read($, parts)).spinner) {
      return next(e)
    }
    const tone = await read($, palette)
    const { Box, Svg, Text } = $.ui.resolve(e)

    // The crystal's lead color and tempo follow what the turn is doing (backdrop.js).
    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        <Svg source={crystalFor(tone, e.props.mode)} alt="Working" width={18} height={18} />
        <Text color="subtle">
          {e.props.message ?? e.props.word}
          {e.props.suffix}
        </Text>
      </Box>
    )
  })

  // Right-click: ask a side question about the selection with /btw. The rows beneath
  // (the engine's own, Facet's other rows) stay under it.
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    const selected = e.props.selection?.text.trim()

    if (selected === undefined || selected === '' || (await $.store.get(STORE_MENU).catch(() => undefined)) === false) {
      return next(e)
    }
    const { Box, Button, Text } = $.ui.resolve(e)
    const quoted = selected.length > 4000 ? `${selected.slice(0, 4000)}…` : selected
    const ask = () => $.prompt.fill({ text: tr('/btw 关于这段：\n{quote}\n\n', { quote: quoted.replace(/^/gm, '> ') }), mode: 'replace' })
    const others = await next(e)

    return (
      <Box flexDirection="column">
        <Button key="facet-btw" onPress={ask}>
          {tr('/btw 追问选中内容')}
          <Text dimColor>{tr('不打断当前任务，侧问一句')}</Text>
        </Button>
        {others}
      </Box>
    )
  })

  on('command.run', { command: 'facet' }, ($, e) => facetCommand($, e.args))

  // The backdrop: the shader plays Prism's glow on the GPU over the SVG scene, which shows
  // alone wherever no shader plays (Reduce Motion, mobile, an older build, a failed shader).
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const name = e.props.scene.startsWith('facet-') ? e.props.scene.slice('facet-'.length) : undefined
    const isWall = name !== undefined && isWallScene(name)
    const scene = name === undefined ? undefined : isWall ? await wallSceneSvg($, name) : sceneSvg(name)

    if (scene === undefined) {
      return next(e)
    }
    const elements = $.ui.resolve(e)
    const { Svg } = elements
    const picture = <Svg source={scene} alt={isWall ? 'Your wallpaper under a smoked veil' : 'A slow prism-colored glow along the horizon'} />

    if (!('Shader' in elements) || elements.Shader === undefined) {
      return picture
    }
    // Subtle: the glow stands still, the SVG alone.
    if (!shaderDraws(glowSettings.motion)) {
      return picture
    }
    const { Shader } = elements
    const glow = shaderValues({
      palette: await read($, palette),
      scheme: e.props.overrideColorScheme ?? 'auto',
      phase: await read($, phase),
      tools: await read($, activeTools),
      contextPercent: (await read($, telemetry)).contextPercent,
      rimTone: glowSettings.rimTone,
      aura: glowSettings.aura / 100,
      pulse,
      ripples: glowSettings.ripples,
      home: await read($, homeScreen),
      wallpaper: isWall,
    })

    // fps is fixed in a shader file (30 or 60): backdrop-shader-60.ts is the same shader at 60,
    // written by tools/sync-shader-fps.mjs.
    return glowSettings.fps === '60' ? (
      <Shader module="./backdrop-shader-60.ts" values={glow}>
        {picture}
      </Shader>
    ) : (
      <Shader module="./backdrop-shader.ts" values={glow}>
        {picture}
      </Shader>
    )
  })

}
