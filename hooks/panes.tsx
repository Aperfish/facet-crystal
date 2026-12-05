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

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderElement, RenderInput } from 'claude-code'

import type { Lead, Palette, Parts } from '../types'
import { EMPTY_TELEMETRY, formatTokens, ringSvg } from './hud.js'
import { RIM_TONES } from './backdrop.js'
import { ACCENT_TONES, CORNER_PRESETS, DEFAULT_ACCENT, DEFAULT_CORNER, DEFAULT_LOOK, LOOKS, MODES } from './palettes.js'
import { SETTINGS_PANE, SETTINGS_TITLE, USAGE_PANE, USAGE_TITLE } from './panes-ids.js'
import { exportConfig, importSummary, parseConfig } from './panes-config.js'
import { LOCAL_PRISM_PETS } from './pet-mode.js'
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

const GLASS_STEPS = ['10', '20', '30', '40', '50', '60', '70', '80', '90']
const AURA_STEPS = Array.from({ length: 11 }, (_, i) => String(i * 10))
const BLUR_STEPS = Array.from({ length: 17 }, (_, i) => String(i * 4))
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

/** Runs /facet with `args`, then redraws what reads the store. */
async function facet($: EngineInterface, args: string) {
  await $.command.run({ command: 'facet', args })
  await $.ui.invalidate('ui.render')
}

/** Applies pasted settings JSON field by field through /facet, then says what went in. */
async function importConfig($: EngineInterface, text: string) {
  const result = parseConfig(text, Object.keys(LOOKS), RIM_TONES, Object.keys(ACCENT_TONES), Object.keys(CORNER_PRESETS))

  for (const args of result.commands) {
    await $.command.run({ command: 'facet', args })
  }
  $.ui.toast(importSummary(result))
  await $.ui.invalidate('ui.render')
}

async function drawSettings($: EngineInterface, e: PaneInput) {
  const elements = $.ui.resolve(e)
  const { Box, Button, Input, Select, Text } = elements
  const Svg = 'Svg' in elements ? elements.Svg : undefined
  const pic = (key: string | undefined, source: string, alt: string, width: number, height: number) =>
    Svg === undefined ? <Box key={key} /> : <Svg key={key} source={source} alt={alt} width={width} height={height} />
  const shown = await read($, parts)
  const sound = (await $.store.get('sound')) === true
  const look = await storedLook($)
  const motion = (await $.store.get('motion')) !== false
  const storedGlass = await $.store.get('glass')
  const glass = typeof storedGlass === 'number' ? String(storedGlass) : '40'
  const storedBlur = await $.store.get('blur')
  const blur = typeof storedBlur === 'number' ? String(storedBlur) : '28'
  const storedRim = await $.store.get('rim')
  const rim = typeof storedRim === 'string' && (RIM_TONES as readonly string[]).includes(storedRim) ? storedRim : 'default'
  const storedAura = await $.store.get('aura')
  const aura = typeof storedAura === 'number' && Number.isInteger(storedAura) && storedAura >= 0 && storedAura <= 100 ? storedAura : 70
  const storedAccent = await $.store.get('accent')
  const accent = typeof storedAccent === 'string' && storedAccent in ACCENT_TONES ? storedAccent : DEFAULT_ACCENT
  const storedCorner = await $.store.get('corner')
  const corner = typeof storedCorner === 'string' && storedCorner in CORNER_PRESETS ? storedCorner : DEFAULT_CORNER
  const soundTool = (await $.store.get('soundTool')) === true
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

  if (e.props.placement === 'widget') {
    return <Text weight="semibold">{`Facet · ${LOOKS[look].label}`}</Text>
  }
  const toggle = (key: 'hud' | 'pets' | 'spinner' | 'fold' | 'toolrows' | 'motion' | 'sound', label: string, isOn: boolean) => (
    <Button key={`toggle-${key}`} onPress={() => facet($, `${key} ${isOn ? 'off' : 'on'}`)}>
      {`${isOn ? '●' : '○'} ${label}`}
    </Button>
  )

  return (
    <Box flexDirection="column" gap={1} paddingX={1}>
      {card(
        'set-look',
        <Box flexDirection="column">
          {head('主题')}
          {(Object.keys(LOOKS) as (keyof typeof LOOKS)[]).map(key => {
            const one = LOOKS[key]
            const modes = [one.dark, one.light].filter((m): m is keyof typeof MODES => m !== undefined)

            return (
              <Box key={`look-${key}`} flexDirection="row" alignItems="center" gap={1}>
                {modes.map(m => pic(`swatch-${key}-${m}`, swatchSvg(MODES[m]), `${one.label} ${MODES[m].label}`, 44, 26))}
                <Button key={`pick-${key}`} onPress={() => facet($, key)}>
                  {`${key === look ? '●' : '○'} ${one.label}`}
                </Button>
              </Box>
            )
          })}
        </Box>,
      )}

      {card(
        'set-parts',
        <Box flexDirection="column">
          {head('组件')}
          {toggle('hud', '底部统计栏（速度 / token / 缓存）', shown.hud)}
          {toggle('pets', '桌宠', shown.pets)}
          {toggle('spinner', '水晶加载图标', shown.spinner)}
          {toggle('fold', '长代码块折叠', shown.fold)}
          {toggle('toolrows', '工具行增强', shown.toolrows)}
          {toggle('motion', '背景动效', motion)}
          {LOCAL_PRISM_PETS && <Select
            key="pet"
            label="桌宠"
            value={shown.pet}
            options={[
              { value: 'prism', label: 'Prism（Clawd + 猫）' },
              { value: 'clawd', label: 'Clawd' },
              { value: 'duo', label: 'Shard + Mochi' },
            ]}
            onSelect={value => facet($, `pets ${value}`)}
          />}
        </Box>,
      )}

      {card(
        'set-glass',
        <Box flexDirection="column">
          {head('玻璃')}
          <Select
            key="glass"
            label="面板不透明度 %"
            value={glass}
            options={withValue(GLASS_STEPS, glass).map(value => ({ value, label: `${value}%` }))}
            onSelect={value => facet($, `glass ${value}`)}
          />
          <Select
            key="blur"
            label="玻璃模糊"
            value={blur}
            options={withValue(BLUR_STEPS, blur).map(value => ({ value, label: value === '0' ? '关' : value }))}
            onSelect={value => facet($, `blur ${value}`)}
          />
          <Select
            key="rim"
            label="输入框光色"
            value={rim}
            options={RIM_TONES.map(value => ({ value, label: value }))}
            onSelect={value => facet($, `rim ${value}`)}
          />
          <Select
            key="aura"
            label="背景光晕强度"
            value={String(aura)}
            options={withValue(AURA_STEPS, String(aura)).map(value => ({ value, label: value === '0' ? '关' : `${value}%` }))}
            onSelect={value => facet($, `aura ${value}`)}
          />
        </Box>,
      )}

      {card(
        'set-shape',
        <Box flexDirection="column">
          {head('强调色与圆角')}
          <Select
            key="accent"
            label="强调色"
            value={accent}
            options={Object.entries(ACCENT_TONES).map(([value, tone]) => ({ value, label: tone.label }))}
            onSelect={value => facet($, `accent ${value}`)}
          />
          <Select
            key="corner"
            label="圆角"
            value={corner}
            options={Object.entries(CORNER_PRESETS).map(([value, preset]) => ({
              value,
              label: `${preset.label}（气泡 ${preset.bubble} · 工具行 ${preset.toolRow}）`,
            }))}
            onSelect={value => facet($, `corner ${value}`)}
          />
        </Box>,
      )}

      {card(
        'set-config',
        <Box flexDirection="column">
          {head('配置')}
          {toggle('sound', '水晶提示音', sound)}
          <Button key="toggle-sound-tool" onPress={() => facet($, `sound tool ${soundTool ? 'off' : 'on'}`)}>
            {`${soundTool ? '●' : '○'} 工具调用轻响${sound ? '' : '（需先开提示音）'}`}
          </Button>
          <Button
            key="config-copy"
            onPress={async press => {
              const copied = await $.ui.copy({ text: exportConfig({ look, ...shown, motion, glass: Number(glass), blur: Number(blur), rim, aura, sound, soundTool, accent, corner }), surface: press.surface })
              if (copied.isCopied) {
                const now = await $.clock.now().catch(() => Date.now())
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
            placeholder="粘贴复制的配置 JSON，回车导入"
            submitLabel="导入"
            onSubmit={text => importConfig($, text)}
          />
        </Box>,
      )}

      {card(
        'set-about',
        <Box flexDirection="column">
          {head('关于')}
          {ABOUT_LINES.map((line, i) => (
            <Text key={`about-${i}`} dimColor>
              {line}
            </Text>
          ))}
        </Box>,
      )}

      <Button key="settings-usage" plain onPress={async () => { await cueUsageGaze($); return $.ui.open({ id: USAGE_PANE, title: USAGE_TITLE }) }}>
        ◔ 用量
      </Button>
    </Box>
  )
}
