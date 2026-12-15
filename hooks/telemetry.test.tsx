// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (Prism's composer HUD, usage-core.js)
// Modified 2026-12-05: new file, tests for how the footer figures are measured: tok/s over
// streamed time, time to first token, pushed usage, compaction, pace and reset countdowns.
// Modified 2026-12-05: the footer keeps speed and tokens only; context and quota are checked
// where they are kept, for the usage pane.
// Modified 2026-12-06: the figures are kept with the conversation, and an opened conversation
// Modified 2026-12-06: these tests read Facet's text in Simplified Chinese, whatever the machine's locale.
// Modified 2026-12-15: the footer line without its leading dots.
// counts its turns and steps from its transcript.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import { formatLeft, paceDelta, streamSpeed, WINDOW_LENGTH_MS } from './hud.js'
import { statusLine } from './hud-row'

// Facet's text in Simplified Chinese here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'zh-CN'
// The mod itself runs apart from this file: its language comes from its settings page.
const ZH = { options: { lang: 'zh-cn' } } as const

const HOUR = 3_600_000
const MINUTE = 60_000

const MODE = {
  plugin: 'facet',
  surface: 'desktop',
  component: 'SessionMode',
  props: { modes: [] },
} as const

/** The telemetry as the mod last wrote it to the session's state. */
function catchTelemetry(on) {
  const kept = { value: undefined, lasts: undefined }
  on('state.set', (_, e, next) => {
    if (e.key === 'telemetry') {
      kept.value = e.value
      kept.lasts = e.lasts
    }

    return next(e)
  })

  return kept
}

const FIGURES = {
  turns: 26, steps: 986, tokens: 87_800_000, cacheRead: 91, cacheWrite: 0, inputTotal: 100,
  tps: 186.4, ttft: null, contextPercent: 40, fiveHour: 34, weekly: 12,
  fiveHourResetsAt: null, weeklyResetsAt: null,
}

/** Every line the mod pins with `$.ui.status`, in order. */
function catchStatus(on) {
  const lines = []
  on('ui.status', (_, e) => (lines.push(e.text), { value: undefined }))

  return lines
}

function usageOf(percent, rateLimits = []) {
  return { context: { percent, tokens: 1000, window: 1_000_000 }, rateLimits }
}

test('speed counts only the streamed time; under 100 ms there is no reading', ZH, () => {
  expect(streamSpeed(400, 1_500, 3_500)).toBe(200)
  expect(streamSpeed(400, 1_500, 1_550)).toBeNull()
  expect(streamSpeed(0, 1_500, 3_500)).toBeNull()
  expect(streamSpeed(400, undefined, 3_500)).toBeNull()
})

test('pace is used percent minus the share of the window gone by', ZH, () => {
  const now = 1_000 * HOUR
  // 2h10m left of 5h: 2h50m gone, 56.7% of the window.
  expect(Math.round(paceDelta(70, now + 130 * MINUTE, now, WINDOW_LENGTH_MS.five_hour) * 100)).toBe(1333)
  expect(paceDelta(70, null, now, WINDOW_LENGTH_MS.five_hour)).toBeNull()
  expect(paceDelta(70, now - 1, now, WINDOW_LENGTH_MS.five_hour)).toBeNull()
  expect([formatLeft(45 * MINUTE), formatLeft(130 * MINUTE), formatLeft(76 * HOUR)]).toEqual(['45m', '2h10m', '3d4h'])
})

test('the footer shows the first-token time after tok/s', ZH, () => {
  expect(statusLine({ ...FIGURES, ttft: 1_240 })).toBe('26轮 986步 · 186 tok/s · 首字 1.2s · 87.8M · 命中 91%')
})

test('a model step times tok/s from its first chunk and keeps the wait before it apart', ZH, async ($, on) => {
  let now = 10_000
  on('clock.now', () => ({ value: now }))
  on('session.usage', () => ({ value: usageOf(30) }))
  on('turn.step', async function* (_, e) {
    now += 1_500
    yield { kind: 'text', index: 0, text: 'ok' }
    now += 2_000

    return {
      turnId: e.turnId, index: e.index, answer: 'ok', toolUses: [], stopReason: 'end_turn',
      usage: { input_tokens: 10, output_tokens: 400, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    }
  })
  const lines = catchStatus(on)

  const step = $.turn.step({ turnId: 't1', index: 0, model: 'test', messageCount: 1 })
  while (!(await step.next()).done) {}
  const ui = await $.ui.mount(MODE)

  // 400 tokens over the 2 s they streamed, not over the 3.5 s the request took.
  expect(lines.at(-1)).toContain('200 tok/s · 首字 1.5s')
  await ui.unmount()
})

test('session.measure carries the figures in, and a compaction clears the old context fill', ZH, async ($, on) => {
  const now = 1_000 * HOUR
  on('clock.now', () => ({ value: now }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  const kept = catchTelemetry(on)
  const five = { kind: 'five_hour', percentUsed: 81, resetsAt: new Date(now + 130 * MINUTE).toISOString() }

  await $.session.measure({ ...usageOf(88, [five]), changed: ['context', 'rateLimits'] })
  expect(kept.value.contextPercent).toBe(88)
  expect(kept.value.fiveHour).toBe(81)
  expect(kept.value.fiveHourResetsAt).toBe(now + 130 * MINUTE)

  // Compacted: the engine has no fill until the next response.
  await $.session.measure({ context: { window: 1_000_000 }, rateLimits: [five], changed: ['context'] })
  expect(kept.value.contextPercent).toBeNull()
})

test('the figures are kept with the conversation, so a resume brings them back', ZH, async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('clock.now', () => ({ value: 0 }))
  const kept = catchTelemetry(on)

  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect(kept.value.turns).toBe(1)
  expect(kept.lasts).toBe('transcript')
})

test('a conversation opened again counts its turns and steps from its transcript', ZH, async ($, on) => {
  on('clock.now', () => ({ value: 0 }))
  on('store.get', (_, e) => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.open', () => ({ value: undefined }))
  on('session.usage', () => ({ value: usageOf(10) }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.turns', () => ({ value: 12 }))
  on('session.messages', () => ({
    value: [
      { role: 'user', text: 'a', toolUses: [] },
      { role: 'assistant', text: '', toolUses: [{}, {}, {}] },
      { role: 'assistant', text: 'done', toolUses: [{}] },
    ],
  }))
  const kept = catchTelemetry(on)

  await $.session.start({ cwd: 'C:/work', surface: 'desktop', isInteractive: true })
  for (let i = 0; i < 100 && kept.value?.turns !== 12; i++) await new Promise(done => setTimeout(done, 5))
  expect(kept.value).toMatchObject({ turns: 12, steps: 4, tokens: 0 })
  expect(kept.lasts).toBe('transcript')
})
