// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (composer HUD, usage-core.js, 512K context vial)
// Modified 2026-12-05: use Facet's redistributable companions as the fallback.
// Modified 2026-12-04: new file. The settings and usage panes, and the upright context
// vial beside the message box, drawn with the Claude Code mod API.
// Modified 2026-12-05: config copy and import, the prompt cache countdown, ContextMenu rows.
// Modified 2026-12-05: the context vial beside the message box removed, at the user's request.
// Modified 2026-12-05: usage charts (token bar, cache ring, tok/s sparkline), own main/subagent
// books, cost, widget form; settings cards with look swatches.
// Modified 2026-12-05: the tok/s history timed over streamed output, as the footer is.
// Modified 2026-12-05: the books are kept by register.tsx's one turn.step hook; this file draws them.
// Modified 2026-12-05: chart colours follow the look and scheme; quota bars in the theme's
// warning/error past 80/92%; the context broken down by category with a compact button
// from 70%; prompt-cache miss causes and recache size; TTFT, latest, 5-step and session
// speeds; the gateway spend limit; off-grid glass/blur/aura values kept in their selects.
// Modified 2026-12-05: accent, corner and tool-cue controls; the three in config copy and import.
// Modified 2026-12-05: the settings pane rebuilt on Prism's control-center logic (settings-panel.js):
// rows drawn from one schema, the three scene presets, sub-tabs kept across sessions, changes
// applied as one batch, and a lenient import that also reads the older format and Prism's own.
// Modified 2026-12-05: buttons call /facet's handler directly; $.command.run skipped it.
// Modified 2026-12-05: a batch writes the plugin's settings page once, after its last command.
// Modified 2026-12-05: a press first takes in what was saved on that page since the pane drew.
// Modified 2026-12-06: the right-click entries follow the menu switch.
// Modified 2026-12-06: the settings pane laid out again: a header with what is on and the usage
// link, preset cards, a segmented tab bar, each tab in titled groups, theme cards two a line.
// Modified 2026-12-06: colour in the settings pane: each group, preset and tab in a hue of its
// own (glyph, heading, a faint wash and edge), gradient gems by the title and the presets.
// Modified 2026-12-06: shown as Facet crystal (the plugin id and /facet stay).
// Modified 2026-12-06: the usage pane laid out again in the settings pane's language: a header
// Modified 2026-12-06: text in the language chosen with /facet lang (hooks/i18n.js).
// with a gem, the turns and steps and the settings button, four overview tiles, and titled
// groups each in a hue of its own; the context breakdown two a line.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderElement, RenderInput } from 'claude-code'

import type { Lead, Palette, Parts } from '../types'
import { EMPTY_TELEMETRY, formatTokens, ringSvg } from './hud.js'
import { DEFAULT_LOOK, LOOKS, MODES } from './palettes.js'
import { SETTINGS_PANE, SETTINGS_TITLE, USAGE_PANE, USAGE_TITLE } from './panes-ids.js'
import { tr } from './i18n.js'
import { cacheLeftShort } from './panes-math.js'
// /facet's own handler, called directly: the engine skips a plugin's own hooks on that plugin's
// own $.command.run, so a button sent through it reached no Facet handler. (A cycle, safe: these
// are only called from a press, long after both modules have loaded.)
import { followSettingsPage, runFacetCommand, writeSettingsPage } from './register'
import {
  commandsFor,
  exportConfig,
  importSummary,
  PART_KEYS,
  parseImport,
  PRESET_LABELS,
  presetActive,
  SCENE_PRESETS,
  SETTINGS_KEYS,
  SETTINGS_SCHEMA,
  SETTINGS_TABS,
  settingsFrom,
  STORE_MENU,
  STORE_TAB,
  tabOf,
} from './settings-schema.js'
import type { PresetId, SettingKey, Settings, SettingValue, TabId } from './settings-schema.js'
import {
  cacheLeft,
  countList,
  EMPTY_SPLIT,
  hitRate,
  missText,
  quotaColor,
  quotaLabel,
  quotaLine,
  recentSpeed,
  sessionSpeed,
  withValue,
} from './panes-math.js'
import {
  breakdownRows,
  hitRingSvg,
  lookInk,
  PART_LABELS,
  segmentSvg,
  sparkSvg,
  squareSvg,
  stackSvg,
  swatchSvg,
} from './panes-visuals.js'

const telemetry = atom({ plugin: 'facet', key: 'telemetry' } as const, EMPTY_TELEMETRY)
const palette = atom({ plugin: 'facet', key: 'palette' } as const, 'obsidian' as Palette)
const usageBooks = atom({ plugin: 'facet', key: 'usage' } as const, EMPTY_SPLIT)
const parts = atom({ plugin: 'facet', key: 'parts' } as const, {
  hud: true,
  pets: true,
  spinner: true,
  fold: true,
  toolrows: true,
  pet: 'duo',
} as Parts)
const NO_ACTOR = { kind: null, at: 0, beat: 0, n: 0 }
const lead = atom({ plugin: 'facet', key: 'lead' } as const, { clawd: NO_ACTOR, cat: NO_ACTOR } as Lead, { shape: 'pets-2' })

async function cueUsageGaze($: EngineInterface): Promise<unknown> {
  const now = await $.clock.now().catch(() => Date.now())
  return update($, lead, l => ({
    clawd: { ...l.clawd, kind: 'gaze' as const, at: l.clawd.beat, n: l.clawd.n + 1, mirror: false, since: now },
    cat: { ...l.cat, kind: 'gaze' as const, at: l.cat.beat, n: l.cat.n + 1, mirror: false, since: now },
    activity: (l.activity ?? 0) + 1,
  })).catch(() => undefined)
}

const ABOUT_LINES = [
  'Facet 是 Obsidian Prism（作者 RMvdesi）的 Claude Code 桌面版移植，GPL-3.0-only 授权。',
  '来源：github.com/RMvdesi/obsidian-prism · Copyright (C) 2026 RMvdesi',
  '与 RMvdesi、Anthropic、Google 均无隶属或背书关系。',
]

/** From this context fill the usage pane offers to compact now. */
const COMPACT_FROM = 70

/** The look the person picked, or the default. */
async function storedLook($: EngineInterface): Promise<keyof typeof LOOKS> {
  const stored = await $.store.get('look')

  return (typeof stored === 'string' && stored in LOOKS ? stored : DEFAULT_LOOK) as keyof typeof LOOKS
}

/** A tok/s figure for a line: whole, or a dash. */
const speedText = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${Math.round(v)}`)

export const register: Register = on => {
  on('ui.render', { component: 'Pane', requestId: USAGE_PANE }, ($, e) => drawUsage($, e))
  on('ui.render', { component: 'Pane', requestId: SETTINGS_PANE }, ($, e) => drawSettings($, e))

  // Two rows in the right-click menu; the rows beneath (/btw, the transcript's) stay.
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    const beneath = await next(e)

    if ((await $.store.get(STORE_MENU).catch(() => undefined)) === false) return beneath
    const { Box, Button } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {beneath}
        <Button key="facet-open-usage" onPress={async () => { await cueUsageGaze($); return $.ui.open({ id: USAGE_PANE, title: tr(USAGE_TITLE) }) }}>
          {tr('打开 Facet crystal 用量')}
        </Button>
        <Button key="facet-open-settings" onPress={() => $.ui.open({ id: SETTINGS_PANE, title: tr(SETTINGS_TITLE) })}>
          {tr('打开 Facet crystal 设置')}
        </Button>
      </Box>
    )
  })
}

type PaneInput = RenderInput<'Pane'>

async function drawUsage($: EngineInterface, e: PaneInput) {
  const elements = $.ui.resolve(e)
  const { Box, Button, Progress, Text } = elements
  // Not every surface's table has Svg: the charts are left out there.
  const Svg = 'Svg' in elements ? elements.Svg : undefined
  const pic = (key: string | undefined, source: string, alt: string, width: number, height: number) =>
    Svg === undefined ? <Box key={key} /> : <Svg key={key} source={source} alt={alt} width={width} height={height} />
  // Not every surface draws a Client: there the countdown is a still line, as of this draw.
  const Client = 'Client' in elements ? elements.Client : undefined
  const t = await read($, telemetry)
  const tone = await read($, palette)
  const books = await read($, usageBooks)
  const now = await $.clock.now()
  const isWidget = e.props.placement === 'widget'
  // The full pane asks for the window broken down (`summary` is local and free); a
  // surface that refuses it still gets the plain figures.
  const usage = isWidget
    ? await $.session.usage().catch(() => undefined)
    : await $.session.usage({ breakdown: 'summary' }).catch(() => $.session.usage().catch(() => undefined))
  const percent = usage?.context.percent ?? t.contextPercent
  const rate = hitRate(t.cacheRead, t.inputTotal)
  const ink = lookInk(await storedLook($))

  if (isWidget) {
    const left = cacheLeftShort(usage?.promptCache?.expiresAt, now)

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        {pic(undefined, ringSvg(percent ?? null, tone), percent === null ? tr('上下文 —') : tr('上下文 {p}%', { p: Math.round(percent) }), 16, 16)}
        <Box flexDirection="column">
          <Text weight="semibold" tabular>{percent === null ? '—' : `${Math.round(percent)}%`}</Text>
          <Text dimColor tabular>{`5h ${t.fiveHour === null ? '—' : `${Math.round(t.fiveHour)}%`} · ${left}`}</Text>
          <Text dimColor tabular>{t.tps === null ? '— tok/s' : `${Math.round(t.tps)} tok/s`}</Text>
        </Box>
      </Box>
    )
  }
  const agents = await $.agent.list().catch(() => [])
  const windows = usage?.rateLimits ?? []
  const mainCounts = countList(books.main)
  const subCounts = countList(books.sub)
  const hasSub = subCounts.some(n => n > 0)
  // A legend entry: the colour as a square in the drawing's scheme, the label in text. `half`
  // sets entries two a line.
  const swatch = (key: string, dark: string, light: string, opacity: number, label: string, half = false) => (
    <Box key={key} flexDirection="row" alignItems="center" gap={1} {...(half ? { width: '47%', flexGrow: 1, minWidth: 18 } : {})}>
      {Svg === undefined ? null : <Svg key={`${key}-sq`} source={squareSvg(dark, light, opacity)} alt={tr('色块')} width={10} height={10} />}
      <Text size="caption" dimColor wrap="truncate">
        {label}
      </Text>
    </Box>
  )
  const legend = (
    <Box key="legend" flexDirection="row" flexWrap="wrap" columnGap={2}>
      {PART_LABELS.map((label, i) => swatch(`legend-${i}`, ink.dark.parts[i] ?? ink.dark.track, ink.light.parts[i] ?? ink.light.track, 1, tr(label)))}
    </Box>
  )
  const breakdown = usage?.context.breakdown
  const rows = breakdown === undefined ? undefined : breakdownRows(breakdown.categories, ink)
  const cache = usage?.promptCache
  const misses = missText(cache?.lastMissCauses)
  const avg5 = recentSpeed(books.tps)
  const avgAll = sessionSpeed(books)
  const ttft = t.ttft === undefined || t.ttft === null ? '—' : `${(t.ttft / 1000).toFixed(1)}s`
  const figures = (counts: number[]) => (
    <Text dimColor tabular size="caption">
      {tr('输入 {i} · 缓存写 {w} · 缓存读 {r} · 输出 {o}', { i: formatTokens(counts[0] ?? 0), w: formatTokens(counts[1] ?? 0), r: formatTokens(counts[2] ?? 0), o: formatTokens(counts[3] ?? 0) })}
    </Text>
  )
  // A fill's hue: calm, then amber past 80% and rose past 92%, as the quota bars warn.
  const fillHue = (value: number | null | undefined): Hue =>
    value === null || value === undefined ? 'slate' : value >= 92 ? 'rose' : value >= 80 ? 'amber' : 'cobalt'
  const five = windows.find(w => w.kind === 'five_hour') ?? windows[0]

  /** A titled group, as the settings pane's: its glyph and heading in its hue over a washed card. */
  const group = (key: string, title: string, hue: Hue, glyph: string, children: (RenderElement | null)[]) => (
    <Box key={key} flexDirection="column" gap="xs">
      <Box key={`${key}-head`} flexDirection="row" alignItems="center" gap="xs" paddingX={1}>
        <Text key={`${key}-glyph`} size="footnote" color={HUES[hue]}>{glyph}</Text>
        <Text key={`${key}-title`} size="footnote" weight="semibold" color={HUES[hue]}>{title}</Text>
      </Box>
      <Box
        key={`${key}-card`}
        flexDirection="column"
        gap="xs"
        borderStyle="round"
        borderColor={wash(hue, '59')}
        backgroundColor={wash(hue, '0f')}
        paddingX={1}
        paddingY="sm"
      >
        {children}
      </Box>
    </Box>
  )
  /** One figure of the overview: a label in its hue, the number large, a caption under it. */
  const tile = (key: string, hue: Hue, label: string, value: string, sub: string) => (
    <Box
      key={key}
      flexDirection="column"
      flexGrow={1}
      minWidth={12}
      borderStyle="round"
      borderColor={wash(hue, '59')}
      backgroundColor={wash(hue, '14')}
      paddingX={1}
      paddingY="sm"
    >
      <Text key={`${key}-label`} size="caption" color={HUES[hue]}>{label}</Text>
      <Text key={`${key}-value`} size="title" weight="semibold" tabular>{value}</Text>
      <Text key={`${key}-sub`} size="caption" dimColor tabular wrap="truncate">{sub}</Text>
    </Box>
  )

  return (
    <Box flexDirection="column" gap={1} paddingX={1}>
      {/* Header: the name, this conversation's turns and steps, and the way to the settings. */}
      <Box key="head" flexDirection="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1}>
        <Box key="head-left" flexDirection="row" alignItems="center" gap={1}>
          {pic('head-gem', gemSvg('facet-gem-usage', HUES.cobalt, HUES.teal, HUES.iris), 'Facet crystal', 30, 30)}
          <Box key="head-text" flexDirection="column">
            <Text key="head-title" size="title" weight="semibold">{tr('用量')}</Text>
            <Box key="head-now" flexDirection="row" flexWrap="wrap" gap="xs">
              <Text key="head-now-turns" size="caption" color={HUES.teal} tabular>{tr('{turns} 轮 {steps} 步', { turns: t.turns, steps: t.steps })}</Text>
              <Text key="head-now-dot" size="caption" dimColor>·</Text>
              <Text key="head-now-tokens" size="caption" color={HUES.iris} tabular>{`${formatTokens(t.tokens)} token`}</Text>
            </Box>
          </Box>
        </Box>
        <Button key="usage-settings" variant="secondary" onPress={() => $.ui.open({ id: SETTINGS_PANE, title: tr(SETTINGS_TITLE) })}>
          {tr('⚙ 设置')}
        </Button>
      </Box>

      {/* The overview: four figures, two or four a line as the pane is wide. */}
      <Box key="tiles" flexDirection="row" flexWrap="wrap" gap={1}>
        {tile(
          'tile-context',
          fillHue(percent),
          tr('上下文'),
          percent === null ? '—' : `${Math.round(percent)}%`,
          usage?.context.tokens === undefined ? tr('窗口占用') : `${formatTokens(usage.context.tokens)} / ${formatTokens(usage.context.window)}`,
        )}
        {tile('tile-hit', 'teal', tr('缓存命中'), rate === null ? '—' : `${rate}%`, tr('读 {n}', { n: formatTokens(t.cacheRead) }))}
        {tile('tile-speed', 'iris', tr('速度'), speedText(t.tps), tr('tok/s · 首字 {t}', { t: ttft }))}
        {tile(
          'tile-quota',
          five === undefined ? 'slate' : fillHue(five.percentUsed) === 'cobalt' ? 'orange' : fillHue(five.percentUsed),
          tr('额度'),
          five === undefined ? '—' : `${Math.round(five.percentUsed)}%`,
          five === undefined ? tr('没有读数') : tr('{label} · 已用', { label: quotaLabel(five.kind) }),
        )}
      </Box>

      {group('usage-context', tr('上下文'), 'cobalt', '◔', [
        <Progress
          key="context-bar"
          label={tr('上下文窗口')}
          value={percent ?? 0}
          max={100}
          valueText={
            usage?.context.tokens === undefined
              ? percent === null
                ? '—'
                : `${Math.round(percent)}%`
              : tr('{used} / {window}（{p}%）', { used: formatTokens(usage.context.tokens), window: formatTokens(usage.context.window), p: Math.round(percent ?? 0) })
          }
        />,
        breakdown === undefined || rows === undefined || rows.rows.length === 0 ? null : (
          <Box key="breakdown" flexDirection="column" gap="xs">
            {pic('breakdown-bar', stackSvg(rows.rows, breakdown.rawMaxTokens, rows.colors), tr('上下文分类构成'), 260, 12)}
            <Box key="breakdown-rows" flexDirection="row" flexWrap="wrap" columnGap={2}>
              {rows.rows.map(row =>
                swatch(
                  `cat-${row.cls}`,
                  row.dark,
                  row.light,
                  row.opacity,
                  tr('{name} {tokens}（{p}%）', { name: row.name, tokens: formatTokens(row.tokens), p: breakdown.rawMaxTokens > 0 ? Math.round((row.tokens / breakdown.rawMaxTokens) * 100) : 0 }),
                  true,
                ),
              )}
            </Box>
          </Box>
        ),
        (percent ?? 0) >= COMPACT_FROM ? (
          <Button
            key="usage-compact"
            variant="primary"
            onPress={async () => {
              const done = await $.session.compact().then(
                result => tr(result.skip === undefined ? '已压缩上下文' : '压缩被跳过'),
                () => tr('现在不能压缩（回合还在进行？）'),
              )
              $.ui.toast(done)
              await $.ui.invalidate('ui.render')
            }}
          >
            {tr('立即压缩')}
          </Button>
        ) : null,
      ])}

      {group('usage-tokens', tr('token 与速度'), 'teal', '∿', [
        <Text key="tokens-main" size="caption" weight="semibold">{tr('主对话')}</Text>,
        pic('seg-main', segmentSvg(mainCounts, ink, 'facet-seg-main'), tr('主对话 token 构成'), 260, 10),
        figures(mainCounts),
        hasSub ? (
          <Box key="tokens-sub" flexDirection="column" gap="xs">
            <Text key="tokens-sub-label" size="caption" weight="semibold">{tr('子代理')}</Text>
            {pic('seg-sub', segmentSvg(subCounts, ink, 'facet-seg-sub'), tr('子代理 token 构成'), 260, 10)}
            {figures(subCounts)}
          </Box>
        ) : null,
        legend,
        <Box key="tokens-charts" flexDirection="row" flexWrap="wrap" alignItems="center" gap={2}>
          <Box key="tokens-hit" flexDirection="row" alignItems="center" gap={1}>
            {pic(undefined, hitRingSvg(rate, ink), rate === null ? tr('缓存命中率 —') : tr('缓存命中率 {p}%', { p: rate }), 36, 36)}
            <Text dimColor tabular>{rate === null ? tr('缓存命中率 —') : tr('缓存命中率 {p}%', { p: rate })}</Text>
          </Box>
          <Box key="tokens-spark" flexDirection="row" alignItems="center" gap={1}>
            {pic(undefined, sparkSvg(books.tps, ink), tr('tok/s 走势'), 160, 28)}
            <Text dimColor tabular>{t.tps === null ? '— tok/s' : `${Math.round(t.tps)} tok/s`}</Text>
          </Box>
        </Box>,
        <Text key="speeds" size="caption" dimColor tabular>
          {tr('首字 {ttft} · 最新 {last} · 近 5 步 {avg5} · 全程 {all} tok/s', { ttft, last: speedText(t.tps), avg5: speedText(avg5), all: speedText(avgAll) })}
        </Text>,
        usage?.cost === undefined ? null : (
          <Text key="cost" size="caption" dimColor tabular>{tr('估算费用 ${usd}（本地按标价估算，不是账单）', { usd: usage.cost.usd.toFixed(2) })}</Text>
        ),
      ])}

      {group('usage-cache', tr('提示缓存'), 'amber', '⧗', [
        Client === undefined ? (
          <Text key="cache-left" dimColor>{cacheLeft(usage?.promptCache?.expiresAt, now)}</Text>
        ) : (
          <Client key="facet-ttl" module="./panes-ttl.tsx" props={{ expiresAt: usage?.promptCache?.expiresAt ?? null, none: tr('缓存：暂无'), expired: tr('缓存已过期'), left: tr('缓存剩余 {t}') }} />
        ),
        cache === undefined ? null : <Text key="cache-ttl" size="caption" dimColor>{tr('有效期 {ttl}', { ttl: tr(cache.ttl === '1h' ? '1 小时' : '5 分钟') })}</Text>,
        cache?.recacheTokens === undefined ? null : (
          <Text key="recache" size="caption" dimColor tabular>{tr('冷了以后重新写入约 {n} token', { n: formatTokens(cache.recacheTokens) })}</Text>
        ),
        misses === null ? null : <Text key="misses" size="caption" dimColor>{tr('上次未命中：{m}', { m: misses })}</Text>,
      ])}

      {group('usage-quota', tr('额度'), 'orange', '▦', [
        windows.length === 0 ? <Text key="quota-none" dimColor>{tr('当前账户没有额度窗口读数')}</Text> : null,
        ...windows.map(w => (
          <Box key={`quota-${w.kind}`} flexDirection="column">
            <Progress
              label={quotaLabel(w.kind)}
              value={Math.min(100, w.percentUsed)}
              max={100}
              valueText={`${Math.round(w.percentUsed)}%`}
              color={quotaColor(w.percentUsed)}
            />
            <Text size="caption" dimColor>{quotaLine(w.kind, w.percentUsed, w.resetsAt === undefined ? undefined : Date.parse(w.resetsAt), now)}</Text>
          </Box>
        )),
      ])}

      {group('usage-agents', tr('子代理'), 'iris', '❖', [
        agents.length === 0 ? <Text key="agents-none" dimColor>{tr('本会话还没有子代理')}</Text> : null,
        ...agents.map(agent => {
          const sum = (agent.usage ?? []).reduce(
            (n, u) => ({
              input: n.input + u.input_tokens,
              cacheRead: n.cacheRead + u.cache_read_input_tokens,
              cacheWrite: n.cacheWrite + u.cache_creation_input_tokens,
              output: n.output + u.output_tokens,
            }),
            { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 },
          )

          return (
            <Text key={`agent-${agent.id}`} dimColor tabular wrap="truncate">
              {tr('{name} · 输入 {i} · 缓存读 {r} · 缓存写 {w} · 输出 {o}', { name: agent.name ?? agent.description, i: formatTokens(sum.input), r: formatTokens(sum.cacheRead), w: formatTokens(sum.cacheWrite), o: formatTokens(sum.output) }) + (agent.cost === undefined ? '' : tr(' · 约 ${usd}', { usd: agent.cost.usd.toFixed(2) }))}
            </Text>
          )
        }),
      ])}
    </Box>
  )
}

/**
 * Prism's applyBatch: every changed key of `patch` through /facet's handler, in the table's order,
 * then one redraw. Returns how many keys it changed.
 */
async function applyPatch($: EngineInterface, patch: Partial<Settings>, drawn: Settings): Promise<number> {
  // A value saved on the plugin's settings page since the pane drew comes in first.
  const current = (await followSettingsPage($)) ? await currentSettings($) : drawn
  const commands = commandsFor(patch, current)

  for (const args of commands) {
    await runFacetCommand($, args)
  }
  // The plugin's settings page follows once for the whole batch.
  if (commands.length > 0) await writeSettingsPage($).catch(() => false)
  await $.ui.invalidate('ui.render')
  return commands.length
}

/** Applies pasted settings leniently, as Prism's import, then says what went in and what was skipped. */
async function importConfig($: EngineInterface, text: string, current: Settings) {
  const result = parseImport(text)
  const changed = result.error === undefined ? await applyPatch($, result.patch, current) : 0

  $.ui.toast(importSummary(result, changed))
}

/** Every setting as it stands: the store's values and the session's parts, each checked against the table. */
async function currentSettings($: EngineInterface): Promise<Settings> {
  const storeKeys = SETTINGS_KEYS.filter(key => key !== 'pet' && !PART_KEYS.includes(key))
  const values = await Promise.all(storeKeys.map(key => $.store.get(key).catch(() => undefined)))
  const stored: Record<string, unknown> = {}

  storeKeys.forEach((key, i) => { stored[key] = values[i] })
  return settingsFrom(stored, await read($, parts))
}

/**
 * The settings pane's own hues: mid tones that read on a dark and a light canvas alike. A
 * group's glyph and heading take the hue; its card a faint wash and a half-clear edge of it.
 */
const HUES = {
  iris: '#8b6cf0',
  cobalt: '#4f8ef0',
  teal: '#22a89a',
  amber: '#e0a030',
  rose: '#e2668f',
  green: '#3fae6a',
  orange: '#e8804a',
  slate: '#8a8fa3',
} as const
type Hue = keyof typeof HUES
/** The hue with an alpha, as #rrggbbaa. */
const wash = (hue: Hue, alpha: string) => `${HUES[hue]}${alpha}`

/** A small cut gem in a gradient from `from` to `to`, the pane's mark for a preset or the title. */
function gemSvg(id: string, from: string, to: string, via?: string): string {
  const stops = via === undefined
    ? `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>`
    : `<stop offset="0" stop-color="${from}"/><stop offset="0.5" stop-color="${via}"/><stop offset="1" stop-color="${to}"/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient></defs><path d="M12 2.5 20.5 9 12 21.5 3.5 9Z" fill="url(#${id})"/><path d="M3.5 9h17M12 2.5 8.5 9 12 21.5 15.5 9Z" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="0.9" stroke-linejoin="round"/></svg>`
}

/** Each scene preset's hue and the second stop of its gem. */
const PRESET_HUES: Record<PresetId, { hue: Hue; to: string }> = {
  ultra: { hue: 'iris', to: '#4fc3f0' },
  focus: { hue: 'cobalt', to: '#7fb2ff' },
  eco: { hue: 'green', to: '#b5e06a' },
}

/** What each scene preset turns on, as a caption under its button. */
const PRESET_HINTS: Record<PresetId, string> = {
  ultra: '流动光晕 · 60 帧 · 桌宠',
  focus: '静态 · 淡光晕 · 无桌宠',
  eco: '无动效 · 无光晕 · 30 帧',
}

/** Each tab's settings split into titled groups; a key a tab gains later lands in 其他. */
type Group = { title: string; hue: Hue; glyph: string; keys: readonly SettingKey[] }
const TAB_GROUPS: Partial<Record<TabId, readonly Group[]>> = {
  appearance: [
    { title: '主题', hue: 'iris', glyph: '◆', keys: ['look'] },
    { title: '色彩', hue: 'rose', glyph: '◐', keys: ['accent', 'rim'] },
    { title: '光晕与形状', hue: 'amber', glyph: '✦', keys: ['aura', 'corner'] },
    { title: '动效', hue: 'teal', glyph: '∿', keys: ['motion', 'fps'] },
    { title: '磨砂玻璃', hue: 'cobalt', glyph: '❖', keys: ['glass', 'blur'] },
    { title: '语言', hue: 'slate', glyph: '文', keys: ['lang'] },
  ],
  interaction: [
    { title: '桌宠', hue: 'orange', glyph: '✿', keys: ['pets', 'pet'] },
    { title: '对话', hue: 'cobalt', glyph: '❞', keys: ['spinner', 'fold', 'toolrows'] },
    { title: '入口', hue: 'iris', glyph: '☰', keys: ['menu'] },
  ],
  modules: [
    { title: '底部统计', hue: 'teal', glyph: '▤', keys: ['hud'] },
    { title: '提示音', hue: 'amber', glyph: '♪', keys: ['sound', 'soundTool'] },
  ],
}
/** The tab bar's glyphs, in the hue of the tab's first group. */
const TAB_MARKS: Record<TabId, { glyph: string; hue: Hue }> = {
  appearance: { glyph: '◆', hue: 'iris' },
  interaction: { glyph: '✿', hue: 'orange' },
  modules: { glyph: '▤', hue: 'teal' },
  about: { glyph: 'ⓘ', hue: 'slate' },
}

/** A look's name without Prism's "(auto)": its card says it follows the system. */
const lookName = (label: string) => label.replace(/ \(auto\)$/, '')

async function drawSettings($: EngineInterface, e: PaneInput) {
  const elements = $.ui.resolve(e)
  const { Box, Button, Input, Select, Text } = elements
  const Svg = 'Svg' in elements ? elements.Svg : undefined
  const pic = (key: string | undefined, source: string, alt: string, width: number, height: number) =>
    Svg === undefined ? <Box key={key} /> : <Svg key={key} source={source} alt={alt} width={width} height={height} />
  const current = await currentSettings($)
  const tab = tabOf(await $.store.get(STORE_TAB).catch(() => undefined))
  const lookLabel = LOOKS[current.look as keyof typeof LOOKS].label

  if (e.props.placement === 'widget') {
    return <Text weight="semibold">{`Facet · ${lookLabel}`}</Text>
  }
  const set = (key: SettingKey, value: SettingValue) => applyPatch($, { [key]: value }, current)
  const pickTab = async (id: TabId) => {
    await $.store.set(STORE_TAB, id)
    await $.ui.invalidate('ui.render')
  }
  const optionLabel = (key: SettingKey) =>
    SETTINGS_SCHEMA[key].options?.find(([v]) => v === current[key])?.[1] ?? String(current[key])

  /** The control of one setting: a switch, a select, the theme cards or a row of segments. */
  const control = (key: SettingKey): RenderElement => {
    const spec = SETTINGS_SCHEMA[key]
    const value = current[key]

    if (spec.control === 'switch') {
      return (
        <Button key={`toggle-${key}`} variant={value === true ? 'primary' : 'secondary'} onPress={() => set(key, value !== true)}>
          {tr(value === true ? '● 开' : '○ 关')}
        </Button>
      )
    }
    if (spec.control === 'select') {
      const values = withValue((spec.options ?? []).map(([v]) => String(v)), String(value))
      const label = (v: string) => spec.options?.find(([o]) => String(o) === v)?.[1] ?? v

      return (
        <Select
          key={`select-${key}`}
          label={tr(spec.title)}
          value={String(value)}
          options={values.map(v => ({ value: v, label: tr(label(v)) }))}
          onSelect={v => set(key, Number(v))}
        />
      )
    }
    if (spec.control === 'looks') {
      // Theme cards, two a line: the swatches, the name, and whether it follows the system.
      return (
        <Box key={`looks-${key}`} flexDirection="row" flexWrap="wrap" gap={1}>
          {(Object.keys(LOOKS) as (keyof typeof LOOKS)[]).map(name => {
            const one = LOOKS[name]
            const modes = [one.dark, one.light].filter((m): m is keyof typeof MODES => m !== undefined)
            const on = name === value
            const kind = tr(modes.length > 1 ? '随系统明暗' : one.dark !== undefined ? '固定暗色' : '固定亮色')

            return (
              <Box
                key={`look-${name}`}
                flexDirection="column"
                gap="xs"
                width="47%"
                flexGrow={1}
                minWidth={18}
                borderStyle="round"
                borderColor={on ? HUES.iris : 'border'}
                {...(on ? { backgroundColor: wash('iris', '1f') } : { borderDimColor: true })}
                padding="sm"
              >
                <Box key={`look-${name}-swatches`} flexDirection="row" gap="xs">
                  {modes.map(m => pic(`swatch-${name}-${m}`, swatchSvg(MODES[m]), `${one.label} ${MODES[m].label}`, 52, 30))}
                </Box>
                <Button key={`seg-look-${name}`} variant={on ? 'primary' : 'secondary'} onPress={() => set('look', name)}>
                  {lookName(one.label)}
                </Button>
                <Text key={`look-${name}-kind`} size="caption" {...(on ? { color: HUES.iris } : { dimColor: true })}>
                  {on ? tr('{kind} · 使用中', { kind }) : kind}
                </Text>
              </Box>
            )
          })}
        </Box>
      )
    }
    // An int's off-grid value (an /facet aura 50, say) gets a segment of its own, so one is always lit.
    const options = [...(spec.options ?? [])]

    if (!options.some(([v]) => v === value)) {
      options.push([value, typeof value === 'number' ? `${value}%` : String(value)])
      options.sort(([a], [b]) => (typeof a === 'number' && typeof b === 'number' ? a - b : 0))
    }
    return (
      <Box key={`seg-${key}`} flexDirection="row" flexWrap="wrap" gap="xs">
        {options.map(([v, label]) => (
          <Button key={`seg-${key}-${String(v)}`} variant={v === value ? 'primary' : 'secondary'} onPress={() => set(key, v)}>
            {tr(label)}
          </Button>
        ))}
      </Box>
    )
  }

  /**
   * One setting. A switch or a select sits on the right of its title; segments and the theme
   * cards take the line under it.
   */
  const row = (key: SettingKey) => {
    const spec = SETTINGS_SCHEMA[key]
    const note = key === 'soundTool' && current.sound !== true ? tr('{desc}（提示音现在是关的）', { desc: tr(spec.desc) }) : tr(spec.desc)
    const beside = spec.control === 'switch' || spec.control === 'select'
    const text = (
      <Box key={`row-${key}-text`} flexDirection="column" flexGrow={1} flexShrink={1} minWidth={16}>
        <Text key={`row-${key}-title`} weight="semibold">{tr(spec.title)}</Text>
        <Text key={`row-${key}-desc`} size="caption" dimColor>{note}</Text>
      </Box>
    )

    return beside ? (
      <Box key={`row-${key}`} flexDirection="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1}>
        {text}
        {control(key)}
      </Box>
    ) : (
      <Box key={`row-${key}`} flexDirection="column" gap="xs">
        {text}
        {control(key)}
      </Box>
    )
  }

  /** A titled group: its glyph and heading in its hue over a rounded card washed in it. */
  const group = (key: string, title: string, hue: Hue, glyph: string, children: RenderElement[]) => (
    <Box key={key} flexDirection="column" gap="xs">
      <Box key={`${key}-head`} flexDirection="row" alignItems="center" gap="xs" paddingX={1}>
        <Text key={`${key}-glyph`} size="footnote" color={HUES[hue]}>{glyph}</Text>
        <Text key={`${key}-title`} size="footnote" weight="semibold" color={HUES[hue]}>{title}</Text>
      </Box>
      <Box
        key={`${key}-card`}
        flexDirection="column"
        gap={1}
        borderStyle="round"
        borderColor={wash(hue, '59')}
        backgroundColor={wash(hue, '0f')}
        paddingX={1}
        paddingY="sm"
      >
        {children}
      </Box>
    </Box>
  )

  const shownTab = SETTINGS_TABS.find(t => t.id === tab) ?? SETTINGS_TABS[0]
  const keys = shownTab.keys.filter(key => !SETTINGS_SCHEMA[key].hidden)
  const groups = (TAB_GROUPS[shownTab.id] ?? [])
    .map(g => ({ ...g, keys: g.keys.filter(k => keys.includes(k)) }))
    .filter(g => g.keys.length > 0)
  const grouped = new Set(groups.flatMap(g => g.keys))
  const rest = keys.filter(k => !grouped.has(k))

  if (rest.length > 0) groups.push({ title: groups.length > 0 ? '其他' : shownTab.title, hue: 'slate', glyph: '•', keys: rest })

  return (
    <Box flexDirection="column" gap={1} paddingX={1}>
      {/* Header: the name, what is on now, and the way to the usage pane. */}
      <Box key="head" flexDirection="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1}>
        <Box key="head-left" flexDirection="row" alignItems="center" gap={1}>
          {pic('head-gem', gemSvg('facet-gem-head', HUES.iris, HUES.amber, HUES.cobalt), 'Facet', 30, 30)}
          <Box key="head-text" flexDirection="column">
            <Text key="head-title" size="title" weight="semibold">Facet crystal</Text>
            <Box key="head-now" flexDirection="row" flexWrap="wrap" gap="xs">
              <Text key="head-now-look" size="caption" color={HUES.iris}>{lookName(lookLabel)}</Text>
              <Text key="head-now-dot1" size="caption" dimColor>·</Text>
              <Text key="head-now-motion" size="caption" color={HUES.teal}>{tr('动效{level}', { level: tr(optionLabel('motion')) })}</Text>
              <Text key="head-now-dot2" size="caption" dimColor>·</Text>
              <Text key="head-now-aura" size="caption" color={HUES.amber}>{tr('光晕 {p}%', { p: current.aura })}</Text>
            </Box>
          </Box>
        </Box>
        <Button key="settings-usage" variant="secondary" onPress={async () => { await cueUsageGaze($); return $.ui.open({ id: USAGE_PANE, title: tr(USAGE_TITLE) }) }}>
          {tr('◔ 用量')}
        </Button>
      </Box>

      {/* Prism's top deck: the scene presets as cards, then the sub-tabs. */}
      <Box key="presets" flexDirection="column" gap="xs">
        <Box key="presets-head" flexDirection="row" alignItems="center" gap="xs" paddingX={1}>
          <Text key="presets-glyph" size="footnote" color={HUES.iris}>✧</Text>
          <Text key="presets-label" size="footnote" weight="semibold" color={HUES.iris}>{tr('场景预设')}</Text>
        </Box>
        <Box key="presets-cards" flexDirection="row" flexWrap="wrap" gap={1}>
          {(Object.keys(SCENE_PRESETS) as PresetId[]).map(id => {
            const on = presetActive(current, id)
            const { hue, to } = PRESET_HUES[id]

            return (
              <Box
                key={`preset-card-${id}`}
                flexDirection="column"
                gap="xs"
                flexGrow={1}
                minWidth={14}
                borderStyle="round"
                borderColor={on ? HUES[hue] : wash(hue, '59')}
                backgroundColor={wash(hue, on ? '29' : '12')}
                padding="sm"
              >
                <Box key={`preset-${id}-top`} flexDirection="row" alignItems="center" gap="xs">
                  {pic(`preset-${id}-gem`, gemSvg(`facet-gem-${id}`, HUES[hue], to), tr(PRESET_LABELS[id]), 22, 22)}
                  <Button key={`preset-${id}`} variant={on ? 'primary' : 'secondary'} onPress={() => applyPatch($, SCENE_PRESETS[id], current)}>
                    {tr(PRESET_LABELS[id])}
                  </Button>
                </Box>
                <Text key={`preset-${id}-hint`} size="caption" {...(on ? { color: HUES[hue] } : { dimColor: true })}>
                  {tr(PRESET_HINTS[id])}
                </Text>
              </Box>
            )
          })}
        </Box>
      </Box>

      <Box
        key="tabs"
        flexDirection="row"
        flexWrap="wrap"
        gap="xs"
        borderStyle="round"
        borderColor={wash(TAB_MARKS[shownTab.id].hue, '59')}
        backgroundColor={wash(TAB_MARKS[shownTab.id].hue, '0f')}
        padding="xs"
      >
        {SETTINGS_TABS.map(t => (
          <Button key={`tab-${t.id}`} variant={t.id === tab ? 'primary' : 'secondary'} {...(t.id === tab ? {} : { plain: true })} onPress={() => pickTab(t.id)}>
            {`${TAB_MARKS[t.id].glyph} ${tr(t.title)}`}
          </Button>
        ))}
      </Box>

      {shownTab.id === 'about'
        ? group(
          'set-about',
          tr('关于'),
          'slate',
          'ⓘ',
          ABOUT_LINES.map((line, i) => (
            <Text key={`about-${i}`} size={i === 0 ? 'body' : 'caption'} dimColor={i !== 0}>
              {tr(line)}
            </Text>
          )),
        )
        : groups.map(g => group(`set-${shownTab.id}-${g.title}`, tr(g.title), g.hue, g.glyph, g.keys.map(row)))}

      {/* Prism's config footer: export and import, under every tab. */}
      {group('set-config', tr('备份与导入'), 'green', '⇅', [
        <Box key="config-row" flexDirection="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1}>
          <Box key="config-text" flexDirection="column" flexGrow={1} flexShrink={1} minWidth={16}>
            <Text key="config-hint" size="caption" dimColor>
              {tr('复制成 JSON 备份或分享；粘贴 Facet 或 Prism 导出的配置导入，认不出的字段会跳过。')}
            </Text>
          </Box>
          <Button
            key="config-copy"
            onPress={async press => {
              const now = await $.clock.now().catch(() => Date.now())
              const copied = await $.ui.copy({ text: exportConfig(current, now), surface: press.surface })
              if (copied.isCopied) {
                await update($, lead, l => ({
                  ...l,
                  clawd: { ...l.clawd, kind: 'codeCopied' as const, at: l.clawd.beat, n: l.clawd.n + 1, mirror: false, since: now },
                  activity: (l.activity ?? 0) + 1,
                })).catch(() => undefined)
              }
              $.ui.toast(copied.isCopied ? tr('已复制 Facet 配置') : tr('复制失败：{reason}', { reason: copied.reason }))
            }}
          >
            {tr('复制配置')}
          </Button>
        </Box>,
        <Input
          key="config-import"
          label={tr('导入配置')}
          placeholder={tr('粘贴配置 JSON，回车导入')}
          submitLabel={tr('导入')}
          onSubmit={text => importConfig($, text, current)}
        />,
      ])}
    </Box>
  )
}
