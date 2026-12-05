// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (long code-block fold, host-workbench-enhancer.js; crystal status marks, style.css)
// Modified 2026-12-05: use Facet's redistributable companions as the fallback.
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

import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Register } from 'claude-code'

import type { Lead, Palette, Parts } from '../types'
import {
  dotSvg,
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
import { SPECTRUM } from './hud.js'
import { STORE_MENU } from './settings-schema.js'

/** The same parts atom as register.tsx's; `fold` and `toolrows` switch these decorations. */
const parts = atom({ plugin: 'facet', key: 'parts' } as const, {
  hud: true,
  pets: true,
  spinner: true,
  fold: true,
  toolrows: true,
  pet: 'duo',
} as Parts)

const palette = atom({ plugin: 'facet', key: 'palette' } as const, 'obsidian' as Palette)
const NO_ACTOR = { kind: null, at: 0, beat: 0, n: 0 }
const lead = atom({ plugin: 'facet', key: 'lead' } as const, { clawd: NO_ACTOR, cat: NO_ACTOR } as Lead, { shape: 'pets-2' })

/** Code blocks the person folded (open until then), as `<message id>#<block>`. */
const folded = new Set<string>()
/** Long outputs and prompts the person opened (folded until then). */
const opened = new Set<string>()
/** When each tool call started and ended, by tool-use id; capped. */
const timing = new Map<string, { start: number; end?: number }>()
const TIMING_CAP = 400
const ERROR = '#e5534b'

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

/** The dot's color: amber while running, the palette's blue or terracotta when done, red on error. */
function dotColor(tone: Palette, state: 'running' | 'done' | 'error'): string {
  const spectrum = SPECTRUM[tone] ?? SPECTRUM.obsidian

  return state === 'error' ? ERROR : state === 'running' ? spectrum[3] : spectrum[0]
}

/** A fold bar button's hover: its own group, lit in the palette's accent at full strength. */
function foldHover(tone: Palette, id: string) {
  return { scope: hoverScope(id), color: FOLD_ACCENT[tone] ?? FOLD_ACCENT.obsidian, dimColor: false }
}

/**
 * The status dot's Svg props. While running it breathes: drawn in the sandboxed frame
 * (`isInteractive`), where a surface runs the drawing's CSS animation.
 */
function dotProps(tone: Palette, state: 'running' | 'done' | 'error') {
  const isRunning = state === 'running'

  return {
    source: dotSvg(dotColor(tone, state), isRunning),
    alt: isRunning ? 'running' : state === 'error' ? 'failed' : 'done',
    width: 10,
    height: 10,
    ...(isRunning ? { isInteractive: true } : {}),
  }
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

                $.ui.toast(done.isCopied ? '已复制代码' : '复制失败')
              }}
            >
              复制代码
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

  // A tool row: Prism's crystal dot before it, the call's time after it.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || !(await isOn($, 'toolrows'))) {
      return next(e)
    }
    const row = await next(e)
    const tone = await read($, palette)
    const { Box, Svg, Text } = $.ui.resolve(e)
    const state = e.props.isErrored || e.props.isInterrupted ? 'error' : e.props.isRunning ? 'running' : 'done'
    const ms = e.props.isRunning ? undefined : took(e.props.tool_use_id)

    return (
      <Box flexDirection="row" alignItems="flex-start" gap={1}>
        <Box flexShrink={0}>
          <Svg {...dotProps(tone, state)} />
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

  // A folded run of calls: the dot follows the group, the badge sums its calls.
  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.isExpanded || !(await isOn($, 'toolrows'))) {
      return next(e)
    }
    const row = await next(e)
    const tone = await read($, palette)
    const { Box, Svg, Text } = $.ui.resolve(e)
    const failed = e.props.calls.some(call => call.isErrored || call.isInterrupted)
    const state = failed ? 'error' : e.props.isActive ? 'running' : 'done'
    const times = e.props.calls.map(call => took(call.tool_use_id))
    const total = times.every(t => t !== undefined) ? times.reduce((a, b) => a + (b ?? 0), 0) : undefined

    return (
      <Box flexDirection="row" alignItems="flex-start" gap={1}>
        <Box flexShrink={0}>
          <Svg {...dotProps(tone, state)} />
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

  // Long Bash output: folded to its first lines until the person opens it.
  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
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
          {isOpen ? '▾ 折叠' : '▸ 展开'} ({cut.count}行)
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
          {isOpen ? '▾ 折叠' : '▸ 展开'} ({cut.count}行)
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
          {isOpen ? '▾ 折叠' : `▸ 展开全部（共 ${cut.count} 行）`}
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
            引用到输入框
            <Text dimColor>把选中内容作为引用追加到输入框</Text>
          </Button>
        )}
        {wantsCode && (
          <Button
            key="facet-btw-code"
            onPress={() =>
              $.prompt.fill({ text: `/btw 解释这段代码：\n\`\`\`\n${cap(code.text)}\n\`\`\`\n\n`, mode: 'replace' })
            }
          >
            /btw 解释这段代码
            <Text dimColor>不打断当前任务，侧问一句</Text>
          </Button>
        )}
      </Box>
    )
  })
}
