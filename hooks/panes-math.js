// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi
// Modified 2026-12-04: new file, the usage pane's figures: quota time-to-limit, token sums.
// Modified 2026-12-05: the gateway's spend limit, quota labels and colours, the session's
// Modified 2026-12-06: text in the language chosen with /facet lang (hooks/i18n.js).
// streamed output and time for an average speed, 5-step average, cache-miss causes, and a
// select's options that keep an off-grid current value.

import { tr, trList } from './i18n.js'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** The length of each rate-limit window, by the engine's `kind`. */
export const WINDOW_MS = { five_hour: 5 * HOUR, seven_day: 7 * DAY }

/** 90 min → "1 小时 30 分", 50 h → "2 天 2 小时". */
export function spanText(ms) {
  const minutes = Math.max(1, Math.round(ms / MINUTE))
  if (minutes < 60) return tr('{n} 分', { n: minutes })
  if (minutes < 24 * 60) return tr('{h} 小时 {m} 分', { h: Math.floor(minutes / 60), m: minutes % 60 })

  return tr('{d} 天 {h} 小时', { d: Math.floor(minutes / (24 * 60)), h: Math.floor((minutes % (24 * 60)) / 60) })
}

/**
 * A straight-line guess at when a window fills: the share used so far over the
 * time elapsed, carried on at the same rate. `resetsAt` is epoch ms.
 */
export function limitEstimate(percentUsed, resetsAt, now, windowMs) {
  if (percentUsed >= 100) return tr('已达上限')
  if (resetsAt === undefined || !Number.isFinite(resetsAt)) return tr('重置时间未知')
  const untilReset = resetsAt - now
  const elapsed = windowMs - untilReset

  if (untilReset <= 0) return tr('窗口已重置')
  if (percentUsed <= 0 || elapsed < 5 * MINUTE) return tr('用量太少，暂无法估算')
  const untilFull = ((100 - percentUsed) / percentUsed) * elapsed

  if (untilFull >= untilReset) return tr('按此速度重置前不会触顶（{reset}后重置）', { reset: spanText(untilReset) })

  return tr('按此速度约 {full} 后触顶（{reset}后重置）', { full: spanText(untilFull), reset: spanText(untilReset) })
}

/** Sums a subagent's per-request usage into the four figures the pane shows. */
export function sumUsage(entries) {
  const sum = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 }
  for (const u of entries ?? []) {
    sum.input += u.input_tokens ?? 0
    sum.cacheRead += u.cache_read_input_tokens ?? 0
    sum.cacheWrite += u.cache_creation_input_tokens ?? 0
    sum.output += u.output_tokens ?? 0
  }

  return sum
}

/** The cache hit rate as a whole percent, or null with no input yet. */
export function hitRate(cacheRead, inputTotal) {
  return inputTotal > 0 ? Math.round((cacheRead / inputTotal) * 100) : null
}

/** "缓存剩余 m:ss" from the cache's expiry and now, both epoch ms; "已过期" past it. */
export function cacheLeft(expiresAt, now) {
  if (expiresAt === undefined) return tr('缓存：暂无')
  const left = Math.ceil((expiresAt - now) / 1000)
  if (left <= 0) return tr('缓存已过期')

  return tr('缓存剩余 {t}', { t: clockText(left) })
}

/** m:ss from whole seconds. */
export function clockText(left) {
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
}

/** The cache's time left without the word cache, for the narrow widget: "剩余 m:ss", "已过期" or a dash. */
export function cacheLeftShort(expiresAt, now) {
  if (expiresAt === undefined) return '—'
  const left = Math.ceil((expiresAt - now) / 1000)

  return left <= 0 ? tr('已过期') : tr('剩余 {t}', { t: clockText(left) })
}

const EIGHTHS = ' ▁▂▃▄▅▆▇█'

const ZERO = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 }
export const EMPTY_SPLIT = { main: ZERO, sub: ZERO, tps: [], streamOut: 0, streamMs: 0 }
const TPS_KEPT = 24

/**
 * Adds one finished step to the books: its tokens to the main conversation's or a
 * subagent's, and for a main step with a reading its tok/s to the history, and its
 * output and streamed time to the session's sums (`streamMs`, when the step was timed).
 */
export function addStep(split, isMain, usage, tps, streamMs) {
  const timed = isMain && tps !== null && typeof streamMs === 'number' && streamMs > 0
  const kind = isMain ? 'main' : 'sub'
  const at = split[kind]
  const next = {
    input: at.input + usage.input_tokens,
    cacheWrite: at.cacheWrite + usage.cache_creation_input_tokens,
    cacheRead: at.cacheRead + usage.cache_read_input_tokens,
    output: at.output + usage.output_tokens,
  }

  return {
    ...split,
    [kind]: next,
    tps: isMain && tps !== null ? [...split.tps, Math.round(tps)].slice(-TPS_KEPT) : split.tps,
    streamOut: (split.streamOut ?? 0) + (timed ? usage.output_tokens : 0),
    streamMs: (split.streamMs ?? 0) + (timed ? streamMs : 0),
  }
}

/** The mean of the latest `n` tok/s readings, or null with none. */
export function recentSpeed(tps, n = 5) {
  const last = tps.slice(-n)

  return last.length === 0 ? null : last.reduce((a, b) => a + b, 0) / last.length
}

/** The session's tok/s: all timed output over all streamed time; null before any. */
export function sessionSpeed(split) {
  const ms = split.streamMs ?? 0

  return ms > 0 ? ((split.streamOut ?? 0) * 1000) / ms : null
}

/** A rate-limit window's label by its `kind`; an unknown kind shows as it is. */
export function quotaLabel(kind) {
  return kind === 'five_hour' ? tr('5 小时窗口') : kind === 'seven_day' ? tr('每周窗口') : kind === 'spend_limit' ? tr('花费上限（网关估算）') : kind
}

/** The theme key a quota bar fills with: error from 92%, warning from 80%, else the surface's own. */
export function quotaColor(percentUsed) {
  return percentUsed >= 92 ? 'error' : percentUsed >= 80 ? 'warning' : undefined
}

/**
 * The line under a quota bar: a straight-line guess for a timed window, and for the
 * spend limit (no known length) only how far over it is and when it resets.
 */
export function quotaLine(kind, percentUsed, resetsAt, now) {
  if (kind in WINDOW_MS) return limitEstimate(percentUsed, resetsAt, now, WINDOW_MS[kind])
  const reset = resetsAt === undefined || !Number.isFinite(resetsAt) ? tr('重置时间未知') : resetsAt <= now ? tr('已重置') : tr('{span}后重置', { span: spanText(resetsAt - now) })
  if (percentUsed > 100) return tr('已超出 {p}%（{reset}）', { p: Math.round(percentUsed - 100), reset })
  if (percentUsed >= 100) return tr('已达上限（{reset}）', { reset })

  return tr('网关按 token 估算，不是账单（{reset}）', { reset })
}

const MISS_LABELS = {
  system_prompt_changed: '系统提示变了',
  tools_changed: '工具列表变了',
  model_changed: '换了模型',
  fast_mode_changed: '切换了快速模式',
  cache_scope_or_ttl_changed: '缓存范围或有效期变了',
  betas_changed: 'beta 选项变了',
  effort_changed: '思考强度变了',
  thinking_mode_changed: '思考模式变了',
  thinking_display_changed: '思考显示变了',
  auto_mode_changed: '自动模式变了',
  overage_changed: '超额设置变了',
  extra_body_changed: '请求附加参数变了',
  defer_loading_changed: '延迟加载变了',
  messages_rewritten: '对话被改写（压缩或清理）',
  ttl_expired_5m: '5 分钟有效期已过',
  ttl_expired_1h: '1 小时有效期已过',
  likely_server_side: '可能是服务端原因',
  unknown: '原因不明',
}

/** The latest cache miss's likely causes as one zh-CN line; an unknown cause as it is. */
export function missText(causes) {
  if (causes === undefined || causes.length === 0) return null

  return trList(causes.map(c => (MISS_LABELS[c] === undefined ? c : tr(MISS_LABELS[c]))))
}

/**
 * A select's options from its step grid, with the current value added in order when a
 * command set it off the grid (glass 35, blur 10), so the select still shows it.
 */
export function withValue(steps, value) {
  if (steps.includes(value)) return steps

  return [...steps, value].sort((a, b) => Number(a) - Number(b))
}

/** The four counts of a StepCounts in the bar's order: input, cache write, cache read, output. */
export function countList(c) {
  return [c.input, c.cacheWrite, c.cacheRead, c.output]
}
