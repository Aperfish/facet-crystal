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

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderElement, RenderInput } from 'claude-code'

import type { Lead, Palette, Parts } from '../types'
import { EMPTY_TELEMETRY, formatTokens, ringSvg } from './hud.js'
import { DEFAULT_LOOK, LOOKS, MODES } from './palettes.js'
import { SETTINGS_PANE, SETTINGS_TITLE, USAGE_PANE, USAGE_TITLE } from './panes-ids.js'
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
        <Button key="facet-open-usage" onPress={async () => { await cueUsageGaze($); return $.ui.open({ id: USAGE_PANE, title: USAGE_TITLE }) }}>
          打开 Facet 用量
        </Button>
        <Button key="facet-open-settings" onPress={() => $.ui.open({ id: SETTINGS_PANE, title: SETTINGS_TITLE })}>
          打开 Facet 设置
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
  const head = (label: string) => (
    <Text key={`h-${label}`} weight="semibold">
      {label}
    </Text>
  )
  const card = (key: string, children: RenderElement) => (
    <Box key={key} flexDirection="column" borderStyle="round" borderColor="border" paddingX={1}>
      {children}
    </Box>
  )

  if (isWidget) {
    const left = usage?.promptCache?.expiresAt === undefined ? '—' : cacheLeft(usage.promptCache.expiresAt, now).replace('缓存', '')

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        {pic(undefined, ringSvg(percent ?? null, tone), percent === null ? '上下文 —' : `上下文 ${Math.round(percent)}%`, 16, 16)}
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
  // A legend entry: the colour as a square in the drawing's scheme, the label in text.
  const swatch = (key: string, dark: string, light: string, opacity: number, label: string) => (
    <Box key={key} flexDirection="row" alignItems="center" gap={1}>
      {Svg === undefined ? null : <Svg key={`${key}-sq`} source={squareSvg(dark, light, opacity)} alt="色块" width={10} height={10} />}
      <Text size="caption" dimColor>
        {label}
      </Text>
    </Box>
  )
  const legend = (
    <Box key="legend" flexDirection="row" flexWrap="wrap" columnGap={2}>
      {PART_LABELS.map((label, i) => swatch(`legend-${i}`, ink.dark.parts[i] ?? ink.dark.track, ink.light.parts[i] ?? ink.light.track, 1, label))}
    </Box>
  )
  const breakdown = usage?.context.breakdown
  const rows = breakdown === undefined ? undefined : breakdownRows(breakdown.categories, ink)
  const cache = usage?.promptCache
  const misses = missText(cache?.lastMissCauses)
  const avg5 = recentSpeed(books.tps)
  const avgAll = sessionSpeed(books)
  const figures = (counts: number[]) => (
    <Text dimColor tabular size="caption">
      {`输入 ${formatTokens(counts[0] ?? 0)} · 缓存写 ${formatTokens(counts[1] ?? 0)} · 缓存读 ${formatTokens(counts[2] ?? 0)} · 输出 ${formatTokens(counts[3] ?? 0)}`}
    </Text>
  )

  return (
    <Box flexDirection="column" gap={1} paddingX={1}>
      {card(
        'usage-context',
        <Box flexDirection="column">
          {head('上下文')}
          <Progress
            label="上下文窗口"
            value={percent ?? 0}
            max={100}
            valueText={
              usage?.context.tokens === undefined
                ? percent === null
                  ? '—'
                  : `${Math.round(percent)}%`
                : `${formatTokens(usage.context.tokens)} / ${formatTokens(usage.context.window)}（${Math.round(percent ?? 0)}%）`
            }
          />
          {breakdown === undefined || rows === undefined || rows.rows.length === 0 ? null : (
            <Box key="breakdown" flexDirection="column">
              {pic('breakdown-bar', stackSvg(rows.rows, breakdown.rawMaxTokens, rows.colors), '上下文分类构成', 220, 12)}
              {rows.rows.map(row =>
                swatch(
                  `cat-${row.cls}`,
                  row.dark,
                  row.light,
                  row.opacity,
                  `${row.name} ${formatTokens(row.tokens)}（${breakdown.rawMaxTokens > 0 ? Math.round((row.tokens / breakdown.rawMaxTokens) * 100) : 0}%）`,
                ),
              )}
            </Box>
          )}
          {(percent ?? 0) >= COMPACT_FROM ? (
            <Button
              key="usage-compact"
              variant="primary"
              onPress={async () => {
                const done = await $.session.compact().then(
                  result => (result.skip === undefined ? '已压缩上下文' : '压缩被跳过'),
                  () => '现在不能压缩（回合还在进行？）',
                )
                $.ui.toast(done)
                await $.ui.invalidate('ui.render')
              }}
            >
              立即压缩
            </Button>
          ) : null}
        </Box>,
      )}

      {card(
        'usage-tokens',
        <Box flexDirection="column">
          {head('token 构成')}
          <Text dimColor size="caption">主对话</Text>
          {pic('seg-main', segmentSvg(mainCounts, ink, 'facet-seg-main'), '主对话 token 构成', 220, 10)}
          {figures(mainCounts)}
          {hasSub ? (
            <Box flexDirection="column">
              <Text dimColor size="caption">子代理</Text>
              {pic('seg-sub', segmentSvg(subCounts, ink, 'facet-seg-sub'), '子代理 token 构成', 220, 10)}
              {figures(subCounts)}
            </Box>
          ) : null}
          {legend}
          <Box flexDirection="row" alignItems="center" gap={1}>
            {pic(undefined, hitRingSvg(rate, ink), rate === null ? '缓存命中率 —' : `缓存命中率 ${rate}%`, 36, 36)}
            <Text dimColor tabular>{rate === null ? '缓存命中率 —' : `缓存命中率 ${rate}%`}</Text>
          </Box>
          <Box flexDirection="row" alignItems="center" gap={1}>
            {pic(undefined, sparkSvg(books.tps, ink), 'tok/s 走势', 160, 28)}
            <Text dimColor tabular>{t.tps === null ? '— tok/s' : `${Math.round(t.tps)} tok/s`}</Text>
          </Box>
          <Text key="speeds" dimColor tabular>
            {`首字 ${t.ttft === undefined || t.ttft === null ? '—' : `${(t.ttft / 1000).toFixed(1)}s`} · 最新 ${speedText(t.tps)} · 近 5 步 ${speedText(avg5)} · 全程 ${speedText(avgAll)} tok/s`}
          </Text>
          <Text dimColor tabular>{`${t.turns} 轮 ${t.steps} 步`}</Text>
          {usage?.cost === undefined ? null : (
            <Text dimColor tabular>{`估算费用 $${usage.cost.usd.toFixed(2)}（本地按标价估算，不是账单）`}</Text>
          )}
        </Box>,
      )}

      {card(
        'usage-cache',
        <Box flexDirection="column">
          {head('提示缓存')}
          {Client === undefined ? (
            <Text dimColor>{cacheLeft(usage?.promptCache?.expiresAt, now)}</Text>
          ) : (
            <Client key="facet-ttl" module="./panes-ttl.tsx" props={{ expiresAt: usage?.promptCache?.expiresAt ?? null }} />
          )}
          <Text dimColor>{cache === undefined ? '' : `有效期 ${cache.ttl === '1h' ? '1 小时' : '5 分钟'}`}</Text>
          {cache?.recacheTokens === undefined ? null : (
            <Text key="recache" dimColor tabular>{`冷了以后重新写入约 ${formatTokens(cache.recacheTokens)} token`}</Text>
          )}
          {misses === null ? null : <Text key="misses" dimColor>{`上次未命中：${misses}`}</Text>}
        </Box>,
      )}

      {card(
        'usage-quota',
        <Box flexDirection="column">
          {head('额度')}
          {windows.length === 0 ? <Text dimColor>当前账户没有额度窗口读数</Text> : null}
          {windows.map(w => (
            <Box key={`quota-${w.kind}`} flexDirection="column">
              <Progress
                label={quotaLabel(w.kind)}
                value={Math.min(100, w.percentUsed)}
                max={100}
                valueText={`${Math.round(w.percentUsed)}%`}
                color={quotaColor(w.percentUsed)}
              />
              <Text dimColor>{quotaLine(w.kind, w.percentUsed, w.resetsAt === undefined ? undefined : Date.parse(w.resetsAt), now)}</Text>
            </Box>
          ))}
        </Box>,
      )}

      {card(
        'usage-agents',
        <Box flexDirection="column">
          {head('子代理')}
          {agents.length === 0 ? <Text dimColor>本会话还没有子代理</Text> : null}
          {agents.map(agent => {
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
                {`${agent.name ?? agent.description} · 输入 ${formatTokens(sum.input)} · 缓存读 ${formatTokens(sum.cacheRead)} · 缓存写 ${formatTokens(sum.cacheWrite)} · 输出 ${formatTokens(sum.output)}${agent.cost === undefined ? '' : ` · 约 $${agent.cost.usd.toFixed(2)}`}`}
              </Text>
            )
          })}
        </Box>,
      )}

      <Button key="usage-settings" plain onPress={() => $.ui.open({ id: SETTINGS_PANE, title: SETTINGS_TITLE })}>
        ⚙ 设置
      </Button>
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

async function drawSettings($: EngineInterface, e: PaneInput) {
  const elements = $.ui.resolve(e)
  const { Box, Button, Input, Select, Text } = elements
  const Svg = 'Svg' in elements ? elements.Svg : undefined
  const pic = (key: string | undefined, source: string, alt: string, width: number, height: number) =>
    Svg === undefined ? <Box key={key} /> : <Svg key={key} source={source} alt={alt} width={width} height={height} />
  const current = await currentSettings($)
  const tab = tabOf(await $.store.get(STORE_TAB).catch(() => undefined))

  if (e.props.placement === 'widget') {
    return <Text weight="semibold">{`Facet · ${LOOKS[current.look as keyof typeof LOOKS].label}`}</Text>
  }
  const set = (key: SettingKey, value: SettingValue) => applyPatch($, { [key]: value }, current)
  const pickTab = async (id: TabId) => {
    await $.store.set(STORE_TAB, id)
    await $.ui.invalidate('ui.render')
  }

  /** Prism's row: title and description, then its control (a switch, a row of segments or a select). */
  const row = (key: SettingKey) => {
    const spec = SETTINGS_SCHEMA[key]
    const value = current[key]
    const note = key === 'soundTool' && current.sound !== true ? `${spec.desc}（提示音现在是关的）` : spec.desc
    let control: RenderElement

    if (spec.control === 'switch') {
      control = (
        <Button key={`toggle-${key}`} variant={value === true ? 'primary' : 'secondary'} onPress={() => set(key, value !== true)}>
          {value === true ? '● 开' : '○ 关'}
        </Button>
      )
    } else if (spec.control === 'select') {
      const values = withValue((spec.options ?? []).map(([v]) => String(v)), String(value))
      const label = (v: string) => spec.options?.find(([o]) => String(o) === v)?.[1] ?? v

      control = (
        <Select
          key={`select-${key}`}
          label={spec.title}
          value={String(value)}
          options={values.map(v => ({ value: v, label: label(v) }))}
          onSelect={v => set(key, Number(v))}
        />
      )
    } else if (spec.control === 'looks') {
      control = (
        <Box key={`looks-${key}`} flexDirection="column">
          {(Object.keys(LOOKS) as (keyof typeof LOOKS)[]).map(name => {
            const one = LOOKS[name]
            const modes = [one.dark, one.light].filter((m): m is keyof typeof MODES => m !== undefined)

            return (
              <Box key={`look-${name}`} flexDirection="row" alignItems="center" gap={1}>
                {modes.map(m => pic(`swatch-${name}-${m}`, swatchSvg(MODES[m]), `${one.label} ${MODES[m].label}`, 44, 26))}
                <Button key={`seg-look-${name}`} variant={name === value ? 'primary' : 'secondary'} onPress={() => set('look', name)}>
                  {one.label}
                </Button>
              </Box>
            )
          })}
        </Box>
      )
    } else {
      // An int's off-grid value (an /facet aura 50, say) gets a segment of its own, so one is always lit.
      const options = [...(spec.options ?? [])]

      if (!options.some(([v]) => v === value)) {
        options.push([value, typeof value === 'number' ? `${value}%` : String(value)])
        options.sort(([a], [b]) => (typeof a === 'number' && typeof b === 'number' ? a - b : 0))
      }
      control = (
        <Box key={`seg-${key}`} flexDirection="row" flexWrap="wrap" gap={1}>
          {options.map(([v, label]) => (
            <Button key={`seg-${key}-${String(v)}`} variant={v === value ? 'primary' : 'secondary'} onPress={() => set(key, v)}>
              {label}
            </Button>
          ))}
        </Box>
      )
    }
    return (
      <Box key={`row-${key}`} flexDirection="column">
        <Box key={`row-${key}-head`} flexDirection="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1}>
          <Box key={`row-${key}-text`} flexDirection="column" flexGrow={1}>
            <Text key={`row-${key}-title`} weight="semibold">{spec.title}</Text>
            <Text key={`row-${key}-desc`} dimColor>{note}</Text>
          </Box>
          {spec.control === 'switch' ? control : null}
        </Box>
        {spec.control === 'switch' ? null : control}
      </Box>
    )
  }
  const card = (key: string, children: RenderElement) => (
    <Box key={key} flexDirection="column" gap={1} borderStyle="round" borderColor="border" paddingX={1}>
      {children}
    </Box>
  )
  const shownTab = SETTINGS_TABS.find(t => t.id === tab) ?? SETTINGS_TABS[0]
  const keys = shownTab.keys.filter(key => !SETTINGS_SCHEMA[key].hidden)

  return (
    <Box flexDirection="column" gap={1} paddingX={1}>
      {/* Prism's top deck: the scene presets, then the sub-tabs. */}
      <Box key="presets" flexDirection="row" flexWrap="wrap" alignItems="center" gap={1}>
        <Text key="presets-label" dimColor>场景预设</Text>
        {(Object.keys(SCENE_PRESETS) as PresetId[]).map(id => (
          <Button
            key={`preset-${id}`}
            variant={presetActive(current, id) ? 'primary' : 'secondary'}
            onPress={() => applyPatch($, SCENE_PRESETS[id], current)}
          >
            {PRESET_LABELS[id]}
          </Button>
        ))}
      </Box>
      <Box key="tabs" flexDirection="row" flexWrap="wrap" gap={1}>
        {SETTINGS_TABS.map(t => (
          <Button key={`tab-${t.id}`} variant={t.id === tab ? 'primary' : 'secondary'} onPress={() => pickTab(t.id)}>
            {t.title}
          </Button>
        ))}
      </Box>

      {shownTab.id === 'about'
        ? card(
          'set-about',
          <Box flexDirection="column">
            <Text key="about-head" weight="semibold">关于</Text>
            {ABOUT_LINES.map((line, i) => (
              <Text key={`about-${i}`} dimColor>
                {line}
              </Text>
            ))}
          </Box>,
        )
        : card(`set-${shownTab.id}`, <Box flexDirection="column" gap={1}>{keys.map(row)}</Box>)}

      {/* Prism's config footer: export and import, under every tab. */}
      {card(
        'set-config',
        <Box flexDirection="column">
          <Text key="config-head" weight="semibold">配置</Text>
          <Text key="config-hint" dimColor>复制成 JSON 备份或分享；粘贴 Facet 或 Prism 导出的配置导入，认不出的字段会跳过。</Text>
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
              $.ui.toast(copied.isCopied ? '已复制 Facet 配置' : `复制失败：${copied.reason}`)
            }}
          >
            复制配置
          </Button>
          <Input
            key="config-import"
            label="导入配置"
            placeholder="粘贴配置 JSON，回车导入"
            submitLabel="导入"
            onSubmit={text => importConfig($, text, current)}
          />
        </Box>,
      )}

      <Button key="settings-usage" plain onPress={async () => { await cueUsageGaze($); return $.ui.open({ id: USAGE_PANE, title: USAGE_TITLE }) }}>
        ◔ 用量
      </Button>
    </Box>
  )
}
