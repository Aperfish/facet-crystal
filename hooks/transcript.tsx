// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (long code-block fold, host-workbench-enhancer.js; crystal status marks, style.css)
// Modified 2026-12-04: Prism's fold pill for long code blocks, drawn on the
// AssistantMessage render site of the Claude Code mod API: a reply's fenced
// block of 48 lines or more gets a `折叠 (N行)` pill that folds it to its first
// 8 lines, `展开 (N行)` opens it again. The engine still draws the markdown.
// Modified 2026-12-04: language badge on the pill; nested (4+) fences and an
// unclosed fence handled; the folded set is capped.
// Modified 2026-12-04: tool rows (ToolUse, ToolGroup) get a crystal status dot
// and an elapsed-time badge timed by a tool.call hook; very long Bash output,
// command output and pasted prompts fold as Prism's long output does.
// Modified 2026-12-04: right-click rows: quote the selection into the prompt and
// ask /btw about a code block.
// Modified 2026-12-05: command-output folding follows the `fold` switch; each code block's
// box keyed; a breathing ring on the running tool dot; fold-bar buttons light in the
// palette's accent on hover; long Glob and WebFetch results fold too.
// Modified 2026-12-06: the right-click rows follow the menu switch.
// Modified 2026-12-06: text in the language chosen with /facet lang (hooks/i18n.js).

import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Register } from 'claude-code'

import type { Lead, Palette, Parts } from '../types'
import {
  elapsed,
  fenceText,
  FOLD_ACCENT,
  foldBadge,
  foldLabel,
  foldOutput,
  foldPlan,
  hoverScope,
  outputText,
  remember,
} from './transcript-fold.js'
import {
  extractStepItems,
  isBackgroundWaitTool,
  isSilentTaskTool,
  ringAlt,
  ringAnimated,
  statusRingSvg,
  stepRingState,
  summarizeSteps,
} from './status-ring.js'
import type { RingState, RingVariant } from './status-ring.js'
import { STORE_MENU } from './settings-schema.js'
import { DEFAULT_PET_MODE } from './pet-mode.js'
import { tr } from './i18n.js'

/** The same parts atom as register.tsx's; `fold` and `toolrows` switch these decorations. */
const parts = atom({ plugin: 'facet', key: 'parts' } as const, {
  hud: true,
  pets: true,
  spinner: true,
  fold: true,
  toolrows: true,
  pet: DEFAULT_PET_MODE,
} satisfies Parts)

const palette = atom({ plugin: 'facet', key: 'palette' } as const, 'obsidian' as Palette)
const waitingBg = atom({ plugin: 'facet', key: 'waitingBg' } as const, false)
const NO_ACTOR = { kind: null, at: 0, beat: 0, n: 0 }
const lead = atom({ plugin: 'facet', key: 'lead' } as const, { clawd: NO_ACTOR, cat: NO_ACTOR } as Lead, { shape: 'pets-2' })

/** Code blocks the person folded (open until then), as `<message id>#<block>`. */
const folded = new Set<string>()
/** Long outputs and prompts the person opened (folded until then). */
const opened = new Set<string>()
/** When each tool call started and ended, by tool-use id; capped. */
const timing = new Map<string, { start: number; end?: number }>()
const TIMING_CAP = 400

async function isOn($: EngineInterface, key: 'fold' | 'toolrows'): Promise<boolean> {
  return (await read($, parts))[key] !== false
}

function flip(set: Set<string>, id: string): void {
  if (!set.delete(id)) {
    remember(set, id)
  }
}

function took(id: string | undefined): number | undefined {
  const t = id === undefined ? undefined : timing.get(id)

  return t?.end === undefined ? undefined : t.end - t.start
}

/** A fold bar button's hover: its own group, lit in the palette's accent at full strength. */
function foldHover(tone: Palette, id: string) {
  return { scope: hoverScope(id), color: FOLD_ACCENT[tone] ?? FOLD_ACCENT.obsidian, dimColor: false }
}

/** Status ring Svg props: animated states use a sandboxed frame so CSS keyframes run on desktop. */
function ringProps(state: RingState, opts?: { variant?: RingVariant }) {
  return {
    source: statusRingSvg(state, { size: 16, palette: 'warm', ...(opts?.variant ? { variant: opts.variant } : {}) }),
    alt: ringAlt(state),
    width: 16,
    height: 16,
    ...(ringAnimated(state) ? { isInteractive: true } : {}),
  }
}

/** Resolve a standalone ToolUse row's ring state, distinguishing foreground execution from background wait. */
function toolRowState(
  props: { tool: string; input: unknown; isRunning: boolean; isErrored: boolean; isInterrupted: boolean },
): RingState {
  if (props.isErrored || props.isInterrupted) return 'error'
  if (props.isRunning) {
    return isBackgroundWaitTool(props.tool, props.input) ? 'waiting' : 'running'
  }

  return 'done'
}

export const register: Register = on => {
  // Times each call: the render hooks read it once the call has ended.
  on('tool.call', { tool: /./ }, async ($, e, next) => {
    const id = e.tool_use_id

    if (id === undefined) {
      return next(e)
    }
    timing.set(id, { start: await $.clock.now() })
    while (timing.size > TIMING_CAP) {
      timing.delete(timing.keys().next().value as string)
    }
    try {
      return await next(e)
    } finally {
      const t = timing.get(id)

      if (t !== undefined) {
        t.end = await $.clock.now()
        $.ui.invalidate('ui.render')
      }
    }
  })

  // A reply with a long fenced block: the engine draws each piece of the reply,
  // and each long block sits under its own fold pill, as in Prism's code-card
  // header. Replies without one are left to the engine as they are. A fence that
  // is still open (streaming) is left whole.
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || !(await isOn($, 'fold'))) {
      return next(e)
    }
    const plan = foldPlan(e.props.text)

    if (!plan.some(piece => piece.kind === 'code')) {
      return next(e)
    }
    const tone = await read($, palette)
    const accent = FOLD_ACCENT[tone] ?? FOLD_ACCENT.obsidian
    const { Box, Button, Text } = $.ui.resolve(e)
    const drawn = []

    for (const [n, piece] of plan.entries()) {
      const props = { ...e.props, isFirstOfReply: e.props.isFirstOfReply && n === 0 }

      if (piece.kind === 'text') {
        drawn.push(await next({ ...e, props: { ...props, text: piece.text } }))
        continue
      }
      const id = `${e.requestId}#${piece.index}`
      const isFolded = folded.has(id)
      const code = await next({ ...e, props: { ...props, text: fenceText(piece, isFolded) } })
      const badge = foldBadge(piece)

      const hover = foldHover(tone, id)

      drawn.push(
        <Box key={`facet-code-${piece.index}`} flexDirection="column">
          <Box flexDirection="row" justifyContent="flex-end" alignItems="center" gap={1}>
            {badge !== '' && <Text dimColor>{badge}</Text>}
            <Button
              key={`facet-copy-${piece.index}`}
              plain
              dimColor
              hover={hover}
              onPress={async press => {
                const done = await $.ui.copy({ text: piece.body.join('\n'), surface: press.surface })
                if (done.isCopied) {
                  const now = await $.clock.now().catch(() => Date.now())
                  await update($, lead, l => ({
                    ...l,
                    clawd: { ...l.clawd, kind: 'codeCopied' as const, at: l.clawd.beat, n: l.clawd.n + 1, mirror: false, since: now },
                    activity: (l.activity ?? 0) + 1,
                  })).catch(() => undefined)
                }

                $.ui.toast(tr(done.isCopied ? '已复制代码' : '复制失败'))
              }}
            >
              {tr('复制代码')}
            </Button>
            <Button
              key={`facet-fold-${piece.index}`}
              plain
              dimColor
              hover={hover}
              onPress={() => {
                flip(folded, id)
                $.ui.invalidate('ui.render')
              }}
            >
              <Text color={accent}>{isFolded ? '▸ ' : '▾ '}</Text>
              {foldLabel(piece, isFolded)}
            </Button>
          </Box>
          {code}
        </Box>,
      )
    }

    return <Box flexDirection="column">{drawn}</Box>
  })

  // A tool row: Prism's status ring before it, the call's time after it.
  // Silent task-bookkeeping calls pass straight through so no orphan ring floats above Desktop's native task card.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || !(await isOn($, 'toolrows')) || isSilentTaskTool(e.props.tool)) {
      return next(e)
    }
    const row = await next(e)
    const { Box, Svg, Text } = $.ui.resolve(e)
    const state = toolRowState(e.props)
    const variant = state === 'running' && e.props.tool === 'Agent' ? 'subagent' : undefined
    const ms = e.props.isRunning ? undefined : took(e.props.tool_use_id)

    return (
      <Box flexDirection="row" alignItems="flex-start" gap={1}>
        <Box flexShrink={0}>
          <Svg {...ringProps(state, variant ? { variant } : undefined)} />
        </Box>
        <Box flexGrow={1} flexShrink={1} flexDirection="column">
          {row}
        </Box>
        {ms !== undefined && (
          <Box flexShrink={0}>
            <Text dimColor>{elapsed(ms)}</Text>
          </Box>
        )}
      </Box>
    )
  })

  // A folded run of calls: the ring follows the group, the badge sums its calls.
  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    if (
      e.surface !== 'desktop' ||
      e.props.isExpanded ||
      !(await isOn($, 'toolrows')) ||
      (e.props.calls.length > 0 && e.props.calls.every(call => isSilentTaskTool(call.tool)))
    ) {
      return next(e)
    }
    const row = await next(e)
    const isWaitingBg = await read($, waitingBg)
    const { Box, Svg, Text } = $.ui.resolve(e)
    const failed = e.props.calls.some(call => call.isErrored || call.isInterrupted)
    let state: RingState = 'done'
    if (failed) {
      state = 'error'
    } else if (e.props.isActive) {
      const runningCalls = e.props.calls.filter(call => call.isRunning)
      const isGroupWaiting =
        (runningCalls.length > 0 && runningCalls.every(call => isBackgroundWaitTool(call.tool, call.input))) ||
        (runningCalls.length === 0 && isWaitingBg)
      state = isGroupWaiting ? 'waiting' : 'running'
    }
    const times = e.props.calls.map(call => took(call.tool_use_id))
    const total = times.every(t => t !== undefined) ? times.reduce((a, b) => a + (b ?? 0), 0) : undefined

    return (
      <Box flexDirection="row" alignItems="flex-start" gap={1}>
        <Box flexShrink={0}>
          <Svg {...ringProps(state)} />
        </Box>
        <Box flexGrow={1} flexShrink={1} flexDirection="column">
          {row}
        </Box>
        {!e.props.isActive && total !== undefined && total > 0 && (
          <Box flexShrink={0}>
            <Text dimColor>{elapsed(total)}</Text>
          </Box>
        )}
      </Box>
    )
  })

  // Step-plan checklist card (TodoWrite / TaskList) and long-output fold.
  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
    if (e.surface === 'desktop' && !e.props.isErrored && (await isOn($, 'toolrows'))) {
      const steps = extractStepItems(e.props.tool, e.props.output)
      if (steps !== null && steps.length > 0) {
        const isWaitingBg = await read($, waitingBg)
        const summary = summarizeSteps(steps, isWaitingBg)
        const { Box, Svg, Text } = $.ui.resolve(e)

        return (
          <Box key="facet-step-plan-wrap" flexDirection="column" gap={1}>
            <Box key="facet-step-plan-head" flexDirection="row" alignItems="center" gap={1}>
              <Svg {...ringProps(summary.state)} />
              <Text dimColor tabular>{`${summary.completed}/${summary.total} steps`}</Text>
            </Box>
            <Box key="facet-step-plan" flexDirection="column" borderStyle="round" borderColor="border" paddingX={1}>
              {steps.map((item, i) => {
                const state = stepRingState(item, isWaitingBg)

                return (
                  <Box key={`facet-step-${i}`} flexDirection="row" alignItems="center" gap={1}>
                    <Box flexShrink={0}>
                      <Svg {...ringProps(state)} />
                    </Box>
                    <Text
                      dimColor={item.status === 'completed'}
                      weight={item.status === 'in_progress' ? 'medium' : 'regular'}
                    >
                      {item.label}
                    </Text>
                  </Box>
                )
              })}
            </Box>
          </Box>
        )
      }
    }

    const found =
      e.surface === 'desktop' && (await isOn($, 'fold')) ? outputText(e.props.tool, e.props.output) : null
    const cut = found === null ? null : foldOutput(found.text)

    if (found === null || cut === null) {
      return next(e)
    }
    const id = `out:${e.requestId}`
    const isOpen = opened.has(id)
    const shown = isOpen ? e.props : { ...e.props, output: found.withText(cut.folded) }
    const result = await next({ ...e, props: shown })
    const { Box, Button } = $.ui.resolve(e)
    const tone = await read($, palette)

    return (
      <Box flexDirection="column">
        {result}
        <Button
          key="facet-out-fold"
          plain
          dimColor
          hover={foldHover(tone, id)}
          onPress={() => {
            flip(opened, id)
            $.ui.invalidate('ui.render')
          }}
        >
          {tr(isOpen ? '▾ 折叠 ({n}行)' : '▸ 展开 ({n}行)', { n: cut.count })}
        </Button>
      </Box>
    )
  })

  // A slash command's long output, folded the same way.
  on('ui.render', { component: 'CommandOutput' }, async ($, e, next) => {
    const cut = e.surface === 'desktop' && (await isOn($, 'fold')) ? foldOutput(e.props.text) : null

    if (cut === null) {
      return next(e)
    }
    const id = `cmd:${e.requestId}`
    const isOpen = opened.has(id)
    const result = await next(isOpen ? e : { ...e, props: { ...e.props, text: cut.folded } })
    const { Box, Button } = $.ui.resolve(e)
    const tone = await read($, palette)

    return (
      <Box flexDirection="column">
        {result}
        <Button
          key="facet-cmd-fold"
          plain
          dimColor
          hover={foldHover(tone, id)}
          onPress={() => {
            flip(opened, id)
            $.ui.invalidate('ui.render')
          }}
        >
          {tr(isOpen ? '▾ 折叠 ({n}行)' : '▸ 展开 ({n}行)', { n: cut.count })}
        </Button>
      </Box>
    )
  })

  // A very long pasted prompt: its first lines, the rest behind the pill.
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const cut =
      e.surface === 'desktop' && e.props.origin.kind === 'composer' && (await isOn($, 'fold'))
        ? foldOutput(e.props.text)
        : null

    if (cut === null) {
      return next(e)
    }
    const id = `user:${e.requestId}`
    const isOpen = opened.has(id)
    const result = await next(isOpen ? e : { ...e, props: { ...e.props, text: cut.folded } })
    const { Box, Button } = $.ui.resolve(e)
    const tone = await read($, palette)

    return (
      <Box flexDirection="column">
        {result}
        <Button
          key="facet-user-fold"
          plain
          dimColor
          hover={foldHover(tone, id)}
          onPress={() => {
            flip(opened, id)
            $.ui.invalidate('ui.render')
          }}
        >
          {isOpen ? tr('▾ 折叠') : tr('▸ 展开全部（共 {n} 行）', { n: cut.count })}
        </Button>
      </Box>
    )
  })

  // Right-click: quote the selection into the prompt, ask /btw about a code block.
  // Rows of the /btw hook in register.tsx are kept by chaining to it.
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    const selected = e.props.selection?.text.trim() ?? ''
    const code = e.props.code
    const wantsQuote = selected !== ''
    const wantsCode = code?.isBlock === true

    if ((!wantsQuote && !wantsCode) || (await $.store.get(STORE_MENU).catch(() => undefined)) === false) {
      return next(e)
    }
    const { Box, Button, Text } = $.ui.resolve(e)
    const cap = (text: string) => (text.length > 4000 ? `${text.slice(0, 4000)}…` : text)
    const others = await next(e)

    return (
      <Box flexDirection="column">
        {others}
        {wantsQuote && (
          <Button
            key="facet-quote"
            onPress={() => $.prompt.fill({ text: `${cap(selected).replace(/^/gm, '> ')}\n\n`, mode: 'append' })}
          >
            {tr('引用到输入框')}
            <Text dimColor>{tr('把选中内容作为引用追加到输入框')}</Text>
          </Button>
        )}
        {wantsCode && (
          <Button
            key="facet-btw-code"
            onPress={() =>
              $.prompt.fill({ text: tr('/btw 解释这段代码：\n```\n{code}\n```\n\n', { code: cap(code.text) }), mode: 'replace' })
            }
          >
            {tr('/btw 解释这段代码')}
            <Text dimColor>{tr('不打断当前任务，侧问一句')}</Text>
          </Button>
        )}
      </Box>
    )
  })
}
