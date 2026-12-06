// SPDX-License-Identifier: GPL-3.0-only
// Facet — the values the mod keeps in $.state for the session.
// Copyright (C) 2026 RMvdesi (Prism companion states)
// Modified 2026-12-05: store stage positions and one-shot pose timing.
// Modified 2026-12-05: distinguish Clawd's tool-error expression from other poses.
// Modified 2026-12-05: the usage pane's main/subagent token books and tok/s history.
// Modified 2026-12-05: time to first token and the rate-limit windows' reset times.
// Modified 2026-12-05: the usage books' streamed output and time.
// Modified 2026-12-05: another mod's backdrop, which Facet dresses (theme-examples).
// Modified 2026-12-05: whether the conversation is still empty, for home-only ripples.

/** The telemetry pill's figures (Obsidian Prism's composer HUD, ported). */
export type Telemetry = {
  /** Main-conversation turns this session. */
  turns: number
  /** Tool calls this session, subagents included. */
  steps: number
  /** All tokens the model calls counted: input, output and cache reads/writes. */
  tokens: number
  /** Input tokens the prompt cache served, and all input tokens, for the hit rate. */
  cacheRead: number
  /** Cache-write (cache-creation) input tokens of the main conversation. */
  cacheWrite: number
  inputTotal: number
  /** Output tokens per second of the latest main-conversation step, over the time it streamed. */
  tps: number | null
  /** That step's time to first token, in milliseconds; absent in values stored by older builds. */
  ttft?: number | null
  /** Context window fill, 0-100. */
  contextPercent: number | null
  /** Rate-limit windows, percent used. */
  fiveHour: number | null
  weekly: number | null
  /** When each window resets, epoch milliseconds; absent in values stored by older builds. */
  fiveHourResetsAt?: number | null
  weeklyResetsAt?: number | null
}

/** Token counts of one loop kind, summed per step: fresh input, cache writes, cache reads, output. */
export type StepCounts = { input: number; cacheWrite: number; cacheRead: number; output: number }
/** The usage pane's own books: main conversation and subagents apart, and a tok/s history. */
export type UsageSplit = {
  main: StepCounts
  sub: StepCounts
  tps: number[]
  /** Main-conversation output tokens and the milliseconds they streamed, for the session's average. */
  streamOut?: number
  streamMs?: number
}

/** Another mod's backdrop Facet dresses instead of replacing: which mod set it, and its scene. */
export type ExternalBackdrop = { plugin: string; scene: string }

/** What the turn is doing, which the companions act out. */
export type Phase = 'idle' | 'working' | 'done' | 'error' | 'look' | 'sleeping' | 'compacting'
/** Modified 2026-12-06: choose Shard with Mochi or Shard alone. */
export type Pet = 'duo' | 'shard'

/** Poses and positions shared by the desktop stage and its render hook. */
export type PetId = 'cat' | 'clawd'
export type StageDuet = 'chatGreet' | 'lookNod' | 'readAlong' | 'catRub'
/** Modified 2026-12-06: Prism's solo daily theater and its rare eggs, played by one companion at a time. */
export type StageDaily =
  | 'dailyStretch' | 'dailyYawn' | 'dailyWave' | 'dailySpin' | 'dailySnack' | 'dailyLook' | 'dailyGaze' | 'dailyTilt'
  | 'eggFire' | 'eggCheer'
export type StageLead = 'poke' | 'hop' | 'tickle' | 'feedDonut' | 'feedCoffee' | 'land' | 'stack' | StageDuet
export type StageSize = { columns: number; rows: number }
export type StagePet = { x: number; lift: number; moving: boolean }
export type StageFrame = StageSize & { cat: StagePet; clawd: StagePet; rider: PetId | null }
export type BehaviorLead =
  | 'salute'
  | 'wow'
  | 'gaze'
  | 'worry'
  | 'happy'
  | 'error'
  | 'typeWrite'
  | 'codeCopied'
  | 'tilt'
  | 'yawn'
  | 'stretch'
  | 'slashCompact'
export type ClawdLead =
  | BehaviorLead
  | 'toolError'
  | 'slashPlan'
  | 'slashGoal'
  | 'slashBoost'
  | 'slashTeam'
  | 'slashBrowser'
  | 'slashSchedule'
  | 'slashGrill'
  | 'slashLearnBulb'
  | StageLead
export type CatLead = BehaviorLead | 'wake' | 'settle' | 'slashLearnBook' | StageLead

/**
 * One companion's opening clip: what it plays once before its base (a cheer or an error for
 * Clawd, the cat waking or settling, a reaction to a click). `beat` counts the changes of the
 * actor's base; the clip plays only while `at` is still that beat, so it never plays twice.
 * `n` restarts the picture.
 */
export type Actor<K extends string> = { kind: K | null; at: number; beat: number; n: number; idleMs?: number | null; mirror?: boolean; since?: number }
/** Clawd's and the cat's opening clips, kept apart so each acts alone. */
export type Lead = {
  clawd: Actor<ClawdLead>
  cat: Actor<CatLead>
  activity?: number
}
export type Palette = 'obsidian' | 'warm'

/** Which parts of the HUD are on. */
/** `fold`: the long-block fold pills in replies; `toolrows`: Facet's drawing of tool rows. */
export type Parts = { hud: boolean; pets: boolean; spinner: boolean; fold: boolean; toolrows: boolean; pet: Pet }

declare module 'claude-code' {
  interface PluginState {
    facet: { telemetry: Telemetry; phase: Phase; palette: Palette; parts: Parts; activeTools: number; prismWriting: boolean; waitingBg: boolean; lead: Shaped<Lead>; prismStage: StageFrame | null; usage: UsageSplit; externalBackdrop: ExternalBackdrop | null; homeScreen: boolean }
  }
}
