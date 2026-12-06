// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: Glob/WebFetch folds, the breathing dot, fold-bar hover, command output on the fold switch.
// Modified 2026-12-06: these tests read Facet's text in Simplified Chinese, whatever the machine's locale.
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import { dotSvg, elapsed, fenceText, foldOutput, foldPlan, hoverScope, outputText, remember } from './transcript-fold.js'

// Facet's text in Simplified Chinese here, whatever the machine's locale.
globalThis.__FACET_LOCALE__ = 'zh-CN'
// The mod itself runs apart from this file: its language comes from its settings page.
const ZH = { options: { lang: 'zh-cn' } } as const

const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i + 1}`).join('\n')
const LONG = `Here is the file:\n\n\`\`\`ts\n${lines(60)}\n\`\`\`\n\nThat is all.`
const SHORT = `Short one:\n\n\`\`\`ts\n${lines(5)}\n\`\`\`\n`

const reply = (text: string) =>
  ({
    plugin: 'facet',
    surface: 'desktop',
    component: 'AssistantMessage',
    requestId: 'msg-1',
    props: { text, isFirstOfReply: true },
  }) as const

const shown = async ui => JSON.stringify(await ui.drawn())

/** Stands in for the engine's drawing beneath the mod: the text it was handed. */
function engineReply(on, seen: Array<{ text: string; isFirstOfReply: boolean }> = []) {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    seen.push({ text: e.props.text, isFirstOfReply: e.props.isFirstOfReply })

    return <Text key={`engine-${seen.length}`}>{e.props.text}</Text>
  })

  return seen
}

test('a long block gets the fold pill; the engine still draws the reply', ZH, async ($, on) => {
  const seen = engineReply(on)
  const ui = await $.ui.mount(reply(LONG))

  expect((await ui.find({ type: 'Button', key: 'facet-fold-0' }))?.text).toContain('折叠 (60行)')
  const tree = await shown(ui)
  expect(tree).toContain('Here is the file:')
  expect(tree).toContain('line 60')
  expect(tree).toContain('That is all.')
  // One engine drawing per piece; only the first opens the reply.
  expect(seen.map(s => s.isFirstOfReply)).toEqual([true, false, false])
  await ui.unmount()
})

test('the pill folds the block to its first lines and opens it again', ZH, async ($, on) => {
  engineReply(on)
  const ui = await $.ui.mount(reply(LONG))

  await ui.press({ key: 'facet-fold-0' })
  expect((await ui.find({ type: 'Button', key: 'facet-fold-0' }))?.text).toContain('展开 (60行)')
  let tree = await shown(ui)
  expect(tree).toContain('line 8')
  expect(tree).not.toContain('line 9\\n')
  expect(tree).not.toContain('line 60')
  expect(tree).toContain('That is all.')

  await ui.press({ key: 'facet-fold-0' })
  tree = await shown(ui)
  expect(tree).toContain('line 60')
  await ui.unmount()
})

test('a reply without a long block is the engine\'s alone', ZH, async ($, on) => {
  const seen = engineReply(on)
  const ui = await $.ui.mount(reply(SHORT))

  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  expect(await shown(ui)).toContain('line 5')
  expect(seen.at(-1)?.text).toBe(SHORT)
  await ui.unmount()
})

test('the terminal is left alone', ZH, async $ => {
  const ui = await $.ui.mount({ ...reply(LONG), surface: 'terminal' })

  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})

test('only closed top-level fences of 48 lines or more fold', ZH, () => {
  expect(foldPlan(LONG).map(p => p.kind)).toEqual(['text', 'code', 'text'])
  expect(foldPlan(SHORT).map(p => p.kind)).toEqual(['text'])
  expect(foldPlan(`\`\`\`\n${lines(60)}`).map(p => p.kind)).toEqual(['text'])
  expect(foldPlan(`    \`\`\`\n${lines(60)}\n    \`\`\``).map(p => p.kind)).toEqual(['text'])
  const [, code] = foldPlan(LONG)
  expect(fenceText(code, true).split('\n')).toHaveLength(11)
  expect(fenceText(code, false)).toBe(`\`\`\`ts\n${lines(60)}\n\`\`\``)
})

test('a 4-backtick fence holds a nested 3-backtick one; an open fence stays whole', ZH, () => {
  const nested = `\`\`\`\`md
\`\`\`js
${lines(60)}
\`\`\`
\`\`\`\``
  const plan = foldPlan(nested)
  expect(plan.map(p => p.kind)).toEqual(['code'])
  expect(plan[0].body).toHaveLength(62)
  expect(plan[0].language).toBe('md')
  // Still streaming: no closing fence yet, so nothing is split or folded.
  expect(foldPlan(`intro
\`\`\`ts
${lines(70)}`).map(p => p.kind)).toEqual(['text'])
})

test('the pill carries the language badge', ZH, async ($, on) => {
  engineReply(on)
  const ui = await $.ui.mount(reply(LONG))
  expect(await ui.find({ type: 'Text', text: 'ts' })).toBeDefined()
  await ui.unmount()
})

test('the folded set stays capped and keeps the newest', ZH, () => {
  const set = new Set<string>()
  for (let i = 0; i < 500; i++) remember(set, `m${i}`, 200)
  expect(set.size).toBe(200)
  expect(set.has('m499')).toBe(true)
  expect(set.has('m0')).toBe(false)
})

test('elapsed time and long output helpers', ZH, () => {
  expect(elapsed(850)).toBe('850ms')
  expect(elapsed(2400)).toBe('2.4s')
  expect(elapsed(65000)).toBe('1m 5s')
  expect(foldOutput(lines(10))).toBeNull()
  const cut = foldOutput(lines(100))
  expect(cut?.count).toBe(100)
  expect(cut?.folded.split('\n')).toHaveLength(13)
})

const ROW = { plugin: 'facet', surface: 'desktop', requestId: 't1' } as const

function engineAny(on) {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    const p = e.props as any

    return <Text key="engine">{p.text ?? p.output?.stdout ?? p.tool ?? 'engine'}</Text>
  })
}

test('a tool row gets the crystal dot and keeps the engine row', ZH, async ($, on) => {
  engineAny(on)
  const ui = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 't1', tool: 'Bash', input: {}, isRunning: false, isErrored: false, isInterrupted: false },
  })
  expect(await ui.find({ type: 'Svg', alt: 'done' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Bash' })).toBeDefined()
  await ui.unmount()
  const bad = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 't2', tool: 'Bash', input: {}, isRunning: false, isErrored: true, isInterrupted: false },
  })
  expect(await bad.find({ type: 'Svg', alt: 'failed' })).toBeDefined()
  await bad.unmount()
})

test('a tool group shows the dot', ZH, async ($, on) => {
  engineAny(on)
  const ui = await $.ui.mount({
    ...ROW,
    component: 'ToolGroup',
    props: { calls: [{ tool: 'Read', input: {}, isRunning: false, isErrored: false }], isActive: true, isExpanded: false },
  })
  expect(await ui.find({ type: 'Svg', alt: 'running' })).toBeDefined()
  await ui.unmount()
})

test('long Bash output folds until opened', ZH, async ($, on) => {
  engineAny(on)
  const mount = () =>
    $.ui.mount({
      ...ROW,
      component: 'ToolResult',
      props: { tool_use_id: 't1', tool: 'Bash', output: { stdout: lines(100), stderr: '' }, isErrored: false },
    })
  const ui = await mount()
  expect(await shown(ui)).not.toContain('line 100')
  expect((await ui.find({ type: 'Button', key: 'facet-out-fold' }))?.text).toContain('展开')
  await ui.press({ key: 'facet-out-fold' })
  expect(await shown(ui)).toContain('line 100')
  await ui.unmount()
})

test('long command output and pasted prompts fold', ZH, async ($, on) => {
  engineAny(on)
  const cmd = await $.ui.mount({
    ...ROW,
    component: 'CommandOutput',
    props: { command: 'x', args: '', text: lines(100), isErrored: false },
  })
  expect(await shown(cmd)).not.toContain('line 100')
  expect(await cmd.find({ type: 'Button', key: 'facet-cmd-fold' })).toBeDefined()
  await cmd.unmount()
  const user = await $.ui.mount({
    ...ROW,
    component: 'UserMessage',
    props: { text: lines(100), origin: { kind: 'composer' }, isExpanded: true },
  })
  expect(await shown(user)).not.toContain('line 100')
  expect(await user.find({ type: 'Button', key: 'facet-user-fold' })).toBeDefined()
  await user.unmount()
})

test('right-click rows: quote the selection and ask /btw about a code block, beside the existing row', ZH, async ($, on) => {
  const filled: Array<{ text: string; mode: string }> = []
  on('prompt.fill', (_, e) => {
    filled.push({ text: e.text, mode: e.mode })

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  const menu = {
    plugin: 'facet',
    surface: 'desktop',
    component: 'ContextMenu',
    requestId: 'm1',
    props: { selection: { text: 'a\nb' }, code: { text: 'let x = 1', isBlock: true } },
  } as const
  const ui = await $.ui.mount(menu)
  await ui.press({ key: 'facet-quote' })
  expect(filled[0]).toEqual({ text: '> a\n> b\n\n', mode: 'append' })
  await ui.press({ key: 'facet-btw-code' })
  expect(filled[1].text).toContain('/btw 解释这段代码')
  expect(filled[1].text).toContain('let x = 1')
  expect(await ui.find({ key: 'facet-btw' })).toBeDefined()
  await ui.unmount()
  const inline = await $.ui.mount({ ...menu, props: { code: { text: 'x', isBlock: false } } })
  expect(await inline.find({ key: 'facet-btw-code' })).toBeUndefined()
  await inline.unmount()
})

test('Read, Grep and MCP text results fold too; other shapes are left alone', ZH, () => {
  const big = lines(100)
  expect(outputText('Read', { type: 'text', file: { filePath: 'a', content: big } })?.text).toBe(big)
  expect(outputText('Grep', { content: big, filenames: [] })?.withText('x')).toEqual({ content: 'x', filenames: [] })
  expect(outputText('mcp__a__b', big)?.text).toBe(big)
  expect(outputText('mcp__a__b', { content: [{ type: 'image' }, { type: 'text', text: big }] })?.text).toBe(big)
  expect(outputText('Read', { type: 'image', file: {} })).toBeNull()
  expect(outputText('Edit', big)).toBeNull()
})

test('long Glob and WebFetch results fold too', ZH, async ($, on) => {
  const names = Array.from({ length: 100 }, (_, i) => `src/f${i + 1}.ts`)
  const glob = outputText('Glob', { filenames: names, numFiles: 100, truncated: false })
  expect(glob?.text.split('\n').length).toBe(100)
  expect(glob?.withText('a\nb')).toEqual({ filenames: ['a', 'b'], numFiles: 100, truncated: false })
  expect(outputText('WebFetch', { result: lines(100), code: 200 })?.withText('x')).toEqual({ result: 'x', code: 200 })
  expect(outputText('WebFetch', lines(3))?.text).toBe(lines(3))
  expect(outputText('Glob', { filenames: [1, 2] })).toBeNull()

  engineAny(on)
  const ui = await $.ui.mount({
    ...ROW,
    component: 'ToolResult',
    props: { tool_use_id: 'g1', tool: 'Glob', output: { filenames: names, numFiles: 100, truncated: false }, isErrored: false },
  })
  expect(await ui.find({ type: 'Button', key: 'facet-out-fold' })).toBeDefined()
  await ui.unmount()
  const web = await $.ui.mount({
    ...ROW,
    component: 'ToolResult',
    props: { tool_use_id: 'w1', tool: 'WebFetch', output: { result: lines(100), code: 200 }, isErrored: false },
  })
  expect(await web.find({ type: 'Button', key: 'facet-out-fold' })).toBeDefined()
  await web.unmount()
})

test('the running dot breathes in its own frame; a finished one is a still image', ZH, async ($, on) => {
  const still = dotSvg('#fff')
  const breathing = dotSvg('#fff', true)
  expect(still).not.toContain('@keyframes')
  expect(breathing).toContain('@keyframes facet-breath')
  expect(breathing).toContain('prefers-reduced-motion')
  for (const svg of [still, breathing]) {
    expect(svg).not.toContain('script')
    expect(svg).not.toContain('href')
  }

  engineAny(on)
  const run = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 'r1', tool: 'Bash', input: {}, isRunning: true, isErrored: false, isInterrupted: false },
  })
  const dot = await run.find({ type: 'Svg', alt: 'running' })
  expect(dot?.props.isInteractive).toBe(true)
  expect(dot?.props.source).toContain('facet-ring-spin')
  expect(dot?.props.source).toContain('data-ring-state="running"')
  await run.unmount()
  const done = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 'r2', tool: 'Bash', input: {}, isRunning: false, isErrored: false, isInterrupted: false },
  })
  expect((await done.find({ type: 'Svg', alt: 'done' }))?.props.isInteractive).toBeUndefined()
  await done.unmount()
})

/** The drawn node whose props carry `key`, depth first. */
function drawnByKey(node, key) {
  if (node === null || typeof node !== 'object') return undefined
  if (node.props?.key === key) return node
  for (const child of node.children ?? []) {
    const found = drawnByKey(child, key)
    if (found !== undefined) return found
  }

  return undefined
}

test('fold bar buttons light in the accent on hover, each bar its own group; code boxes are keyed', ZH, async ($, on) => {
  engineAny(on)
  const ui = await $.ui.mount(reply(LONG))
  // A hover is drawn beside the props, so it is read off the drawn tree.
  const tree = await ui.drawn()
  const fold = drawnByKey(tree, 'facet-fold-0')
  const copy = drawnByKey(tree, 'facet-copy-0')
  expect(fold?.hover).toEqual({ scope: hoverScope('msg-1#0'), color: '#4f86e8', dimColor: false })
  expect(copy?.hover?.scope).toBe(fold?.hover?.scope)
  expect(await ui.find({ type: 'Box', key: 'facet-code-0' })).toBeDefined()
  await ui.unmount()
  expect(hoverScope('msg-1#0')).not.toBe(hoverScope('msg-2#0'))
  expect(hoverScope('x'.repeat(500)).length).toBeLessThanOrEqual(64)
})

test('a long Read result folds on the desktop', ZH, async ($, on) => {
  engineAny(on)
  const ui = await $.ui.mount({
    ...ROW,
    component: 'ToolResult',
    props: { tool_use_id: 't1', tool: 'Read', output: { type: 'text', file: { content: lines(100) } }, isErrored: false },
  })
  expect(await ui.find({ type: 'Button', key: 'facet-out-fold' })).toBeDefined()
  await ui.unmount()
})

test('the code pill has a copy button; a long prompt says what opens', ZH, async ($, on) => {
  engineAny(on)
  const ui = await $.ui.mount(reply(LONG))
  expect((await ui.find({ type: 'Button', key: 'facet-copy-0' }))?.text).toContain('复制代码')
  await ui.unmount()
  const user = await $.ui.mount({
    ...ROW,
    component: 'UserMessage',
    props: { text: lines(100), origin: { kind: 'composer' }, isExpanded: true },
  })
  expect((await user.find({ type: 'Button', key: 'facet-user-fold' }))?.text).toContain('展开全部（共 100 行）')
  await user.unmount()
})

const OFF = (over: object) => ({ hud: true, pets: true, spinner: true, fold: true, toolrows: true, pet: 'prism', ...over })

function seedParts(on, parts: object) {
  on('state.get', (_, e, next) => (e.key === 'parts' ? { value: { value: parts, version: 1 } } : next(e)))
}

test('fold off: replies, results and prompts are the engine\'s untouched', ZH, async ($, on) => {
  seedParts(on, OFF({ fold: false }))
  engineAny(on)
  const msg = await $.ui.mount(reply(LONG))
  expect(await msg.find({ type: 'Button' })).toBeUndefined()
  await msg.unmount()
  const res = await $.ui.mount({
    ...ROW,
    component: 'ToolResult',
    props: { tool_use_id: 't1', tool: 'Bash', output: { stdout: lines(100), stderr: '' }, isErrored: false },
  })
  expect(await res.find({ type: 'Button' })).toBeUndefined()
  expect(await shown(res)).toContain('line 100')
  await res.unmount()
  const user = await $.ui.mount({
    ...ROW,
    component: 'UserMessage',
    props: { text: lines(100), origin: { kind: 'composer' }, isExpanded: true },
  })
  expect(await user.find({ type: 'Button' })).toBeUndefined()
  await user.unmount()
  const cmd = await $.ui.mount({
    ...ROW,
    component: 'CommandOutput',
    props: { command: 'x', args: '', text: lines(100), isErrored: false },
  })
  expect(await cmd.find({ type: 'Button' })).toBeUndefined()
  expect(await shown(cmd)).toContain('line 100')
  await cmd.unmount()
})

test('toolrows off: no dot or badge, but command output still folds (that is the fold switch)', ZH, async ($, on) => {
  seedParts(on, OFF({ toolrows: false }))
  engineAny(on)
  const use = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 't1', tool: 'Bash', input: {}, isRunning: false, isErrored: false, isInterrupted: false },
  })
  expect(await use.find({ type: 'Svg' })).toBeUndefined()
  await use.unmount()
  const group = await $.ui.mount({
    ...ROW,
    component: 'ToolGroup',
    props: { calls: [], isActive: true, isExpanded: false },
  })
  expect(await group.find({ type: 'Svg' })).toBeUndefined()
  await group.unmount()
  const cmd = await $.ui.mount({
    ...ROW,
    component: 'CommandOutput',
    props: { command: 'x', args: '', text: lines(100), isErrored: false },
  })
  expect(await cmd.find({ type: 'Button', key: 'facet-cmd-fold' })).toBeDefined()
  await cmd.unmount()
})

