// SPDX-License-Identifier: GPL-3.0-only
// @ts-nocheck: the test stubs answer only the fields the mod reads.
import { expect, test } from 'claude-code/testing'

import {
  extractStepItems,
  isBackgroundWaitTool,
  isSilentTaskTool,
  RING_STATES,
  statusRingSvg,
  stepRingState,
  summarizeSteps,
} from './status-ring.js'

const ROW = { plugin: 'facet', surface: 'desktop', requestId: 'sr-1' } as const

function engineAny(on) {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    const p = e.props as any

    return <Text key="engine">{p.text ?? p.output?.stdout ?? p.tool ?? 'engine'}</Text>
  })
}

test('all 5 status ring SVGs carry Prism CSS tokens, conic arcs, subagent pill, motion rules and zero unsafe markup', () => {
  const run = statusRingSvg('running')
  expect(run).toContain('viewBox="0 0 20 20"')
  expect(run).toContain('data-ring-state="running"')
  expect(run).toContain('data-ring-palette="warm"')
  expect(run).toContain('2.4s')
  expect(run).toContain('facet-ring-spin')
  expect(run).toContain('facet-ring-star')
  expect(run).toContain('#191715')
  expect(run).toContain('#fce8dc')
  expect(run).toContain('#8c3f27')
  expect(run).toContain('#d97757')
  expect(run).toContain('#f6bd60')
  expect(run).toContain('url(#facet-ro)')
  expect(run).toContain('url(#facet-rs)')
  expect(run.match(/<path /g)?.length).toBeGreaterThanOrEqual(24)
  expect(run).toContain('prefers-reduced-motion')

  const obsRun = statusRingSvg('running', { palette: 'obsidian' })
  expect(obsRun).toContain('data-ring-palette="obsidian"')
  expect(obsRun).toContain('#0f131d')
  expect(obsRun).toContain('#dceeff')
  expect(obsRun).toContain('#3186ff')
  expect(obsRun).toContain('#5cc6fc')

  const subRun = statusRingSvg('running', { variant: 'subagent' })
  expect(subRun).toContain('<rect ')
  expect(subRun).toContain('width="7" height="2"')

  const wait = statusRingSvg('waiting')
  expect(wait).toContain('data-ring-state="waiting"')
  expect(wait).toContain('facet-ring-wait')
  expect(wait).toContain('#e5a93b')
  expect(wait).toContain('#f6d48a')
  expect(wait).toContain('prefers-reduced-motion')

  const done = statusRingSvg('done')
  expect(done).toContain('data-ring-state="done"')
  expect(done).toContain('#56a87e')
  expect(done).toContain('#6ec497')
  expect(done).toContain('<path ')
  expect(done).not.toContain('@keyframes')

  const pending = statusRingSvg('pending')
  expect(pending).toContain('data-ring-state="pending"')
  expect(pending).toContain('#a39e93')
  expect(pending).toContain('#c2beb5')
  expect(pending).toContain('<circle ')
  expect(pending).not.toContain('@keyframes')

  const err = statusRingSvg('error')
  expect(err).toContain('data-ring-state="error"')
  expect(err).toContain('#e5534b')
  expect(err).toContain('#ee756e')
  expect(err).not.toContain('@keyframes')

  for (const s of RING_STATES) {
    for (const palette of ['warm', 'obsidian'] as const) {
      const svg = statusRingSvg(s, { palette })
      expect(svg).not.toContain('script')
      expect(svg).not.toContain('href')
      expect(svg).not.toContain('foreignObject')
      expect(svg).not.toContain('data:')
    }
  }
})

test('isBackgroundWaitTool identifies Monitor, TaskOutput, WaitForMcpServers and background Bash/Agent', () => {
  expect(isBackgroundWaitTool('Monitor', {})).toBe(true)
  expect(isBackgroundWaitTool('TaskOutput', { task_id: 'a' })).toBe(true)
  expect(isBackgroundWaitTool('WaitForMcpServers', {})).toBe(true)
  expect(isBackgroundWaitTool('Bash', { command: 'sleep 5', run_in_background: true })).toBe(true)
  expect(isBackgroundWaitTool('Agent', { prompt: 'work', run_in_background: true })).toBe(true)
  expect(isBackgroundWaitTool('Agent', { prompt: 'work', isolation: 'remote' })).toBe(true)

  expect(isBackgroundWaitTool('Bash', { command: 'ls' })).toBe(false)
  expect(isBackgroundWaitTool('Read', { file_path: 'a.ts' })).toBe(false)
  expect(isBackgroundWaitTool('Edit', {})).toBe(false)
})

test('extractStepItems, stepRingState and summarizeSteps handle TodoWrite and TaskList', () => {
  const todos = extractStepItems('TodoWrite', {
    oldTodos: [],
    newTodos: [
      { content: 'Step 1', status: 'completed', activeForm: 'S1' },
      { content: 'Step 2', status: 'in_progress', activeForm: 'S2' },
      { content: 'Step 3', status: 'pending', activeForm: 'S3' },
    ],
  })
  expect(todos).toHaveLength(3)
  expect(stepRingState(todos![0], false)).toBe('done')
  expect(stepRingState(todos![1], false)).toBe('running')
  expect(stepRingState(todos![1], true)).toBe('waiting')
  expect(stepRingState(todos![2], false)).toBe('pending')
  expect(summarizeSteps(todos!, false)).toEqual({ completed: 1, total: 3, state: 'running' })
  expect(summarizeSteps(todos!, true)).toEqual({ completed: 1, total: 3, state: 'waiting' })

  const tasks = extractStepItems('TaskList', {
    tasks: [
      { id: '1', subject: 'A', status: 'completed', blockedBy: [] },
      { id: '2', subject: 'B', status: 'in_progress', blockedBy: ['9'] },
      { id: '3', subject: 'C', status: 'pending', blockedBy: [] },
    ],
  })
  expect(stepRingState(tasks![1], false)).toBe('waiting')
  expect(summarizeSteps(tasks!, false)).toEqual({ completed: 1, total: 3, state: 'waiting' })
  expect(summarizeSteps([{ status: 'completed', isBlocked: false }], false).state).toBe('done')
  expect(summarizeSteps([{ status: 'pending', isBlocked: false }], false).state).toBe('pending')
  expect(extractStepItems('Bash', { stdout: 'ok' })).toBeNull()
})

test('ToolUse and ToolGroup render Prism rings per state, use subagent pill for foreground Agent, and emit no orphan ring on silent task tools', async ($, on) => {
  engineAny(on)

  const fgRun = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 'u1', tool: 'Bash', input: { command: 'npm test' }, isRunning: true, isErrored: false, isInterrupted: false },
  })
  const fgSvg = await fgRun.find({ type: 'Svg' })
  expect(fgSvg?.props.isInteractive).toBe(true)
  expect(fgSvg?.props.source).toContain('data-ring-state="running"')
  expect(fgSvg?.props.source).toContain('data-ring-palette="warm"')
  await fgRun.unmount()

  const fgAgent = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 'u1a', tool: 'Agent', input: { prompt: 'search' }, isRunning: true, isErrored: false, isInterrupted: false },
  })
  const fgAgentSvg = await fgAgent.find({ type: 'Svg' })
  expect(fgAgentSvg?.props.isInteractive).toBe(true)
  expect(fgAgentSvg?.props.source).toContain('data-ring-state="running"')
  expect(fgAgentSvg?.props.source).toContain('<rect ')
  await fgAgent.unmount()

  const bgAgent = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 'u1b', tool: 'Agent', input: { prompt: 'bg', run_in_background: true }, isRunning: true, isErrored: false, isInterrupted: false },
  })
  const bgAgentSvg = await bgAgent.find({ type: 'Svg' })
  expect(bgAgentSvg?.props.isInteractive).toBe(true)
  expect(bgAgentSvg?.props.source).toContain('data-ring-state="waiting"')
  await bgAgent.unmount()

  const bgWait = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 'u2', tool: 'Monitor', input: { description: 'watch', timeout_ms: 1000 }, isRunning: true, isErrored: false, isInterrupted: false },
  })
  const bgSvg = await bgWait.find({ type: 'Svg' })
  expect(bgSvg?.props.isInteractive).toBe(true)
  expect(bgSvg?.props.source).toContain('data-ring-state="waiting"')
  await bgWait.unmount()

  const done = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 'u3', tool: 'Read', input: {}, isRunning: false, isErrored: false, isInterrupted: false },
  })
  const doneSvg = await done.find({ type: 'Svg' })
  expect(doneSvg?.props.isInteractive).toBeUndefined()
  expect(doneSvg?.props.source).toContain('data-ring-state="done"')
  await done.unmount()

  // Silent task-bookkeeping tools must pass straight through with no orphan Svg ring
  for (const silentTool of ['TaskCreate', 'TaskUpdate', 'TodoWrite'] as const) {
    expect(isSilentTaskTool(silentTool)).toBe(true)
    const silent = await $.ui.mount({
      ...ROW,
      component: 'ToolUse',
      props: { tool_use_id: `u-silent-${silentTool}`, tool: silentTool, input: {}, isRunning: false, isErrored: false, isInterrupted: false },
    })
    expect(await silent.find({ type: 'Svg' })).toBeUndefined()
    await silent.unmount()
  }

  const silentGrp = await $.ui.mount({
    ...ROW,
    component: 'ToolGroup',
    props: {
      calls: [
        { tool: 'TaskCreate', input: {}, isRunning: false, isErrored: false, isInterrupted: false },
        { tool: 'TaskUpdate', input: {}, isRunning: false, isErrored: false, isInterrupted: false },
      ],
      isActive: true,
      isExpanded: false,
    },
  })
  expect(await silentGrp.find({ type: 'Svg' })).toBeUndefined()
  await silentGrp.unmount()

  const failed = await $.ui.mount({
    ...ROW,
    component: 'ToolUse',
    props: { tool_use_id: 'u5', tool: 'Bash', input: {}, isRunning: false, isErrored: true, isInterrupted: false },
  })
  expect((await failed.find({ type: 'Svg' }))?.props.source).toContain('data-ring-state="error"')
  await failed.unmount()

  const grpRun = await $.ui.mount({
    ...ROW,
    component: 'ToolGroup',
    props: { calls: [{ tool: 'Read', input: {}, isRunning: true, isErrored: false, isInterrupted: false }], isActive: true, isExpanded: false },
  })
  expect((await grpRun.find({ type: 'Svg' }))?.props.source).toContain('data-ring-state="running"')
  await grpRun.unmount()

  const grpWait = await $.ui.mount({
    ...ROW,
    component: 'ToolGroup',
    props: { calls: [{ tool: 'TaskOutput', input: {}, isRunning: true, isErrored: false, isInterrupted: false }], isActive: true, isExpanded: false },
  })
  expect((await grpWait.find({ type: 'Svg' }))?.props.source).toContain('data-ring-state="waiting"')
  await grpWait.unmount()

  const grpDone = await $.ui.mount({
    ...ROW,
    component: 'ToolGroup',
    props: { calls: [{ tool: 'Read', input: {}, isRunning: false, isErrored: false, isInterrupted: false }], isActive: false, isExpanded: false },
  })
  expect((await grpDone.find({ type: 'Svg' }))?.props.source).toContain('data-ring-state="done"')
  await grpDone.unmount()
})

test('ToolResult renders 5-step TodoWrite card with 3 done, 1 waiting/running, 1 pending, and respects toolrows off', async ($, on) => {
  let overrides: Record<string, unknown> = {}
  on('state.get', (_, e, next) =>
    e.key in overrides ? { value: { value: overrides[e.key], version: 1 } } : next(e),
  )
  engineAny(on)
  const todos = [
    { content: 'Back up 1.0.10 plugin files on VPS', status: 'completed', activeForm: 'Backing up' },
    { content: 'Update alias_resolution.py for Japanese tag expansion', status: 'completed', activeForm: 'Updating' },
    { content: 'Update main.py and metadata.yaml to 1.0.11', status: 'completed', activeForm: 'Updating' },
    { content: 'Run isolated live 500+ likes regression suite', status: 'in_progress', activeForm: 'Running suite' },
    { content: 'Reload AstrBot and verify 1.0.11 state', status: 'pending', activeForm: 'Reloading' },
  ]
  const mountCard = () =>
    $.ui.mount({
      ...ROW,
      component: 'ToolResult',
      props: { tool_use_id: 'todo-1', tool: 'TodoWrite', output: { oldTodos: [], newTodos: todos }, isErrored: false },
    })

  // Foreground active: header + step 4 are running (orange spin)
  const fg = await mountCard()
  expect(await fg.find({ type: 'Text', text: '3/5 steps' })).toBeDefined()
  const fgSvgs = await fg.findAll({ type: 'Svg' })
  expect(fgSvgs).toHaveLength(6)
  expect(fgSvgs[0].props.source).toContain('data-ring-state="running"')
  expect(fgSvgs[1].props.source).toContain('data-ring-state="done"')
  expect(fgSvgs[2].props.source).toContain('data-ring-state="done"')
  expect(fgSvgs[3].props.source).toContain('data-ring-state="done"')
  expect(fgSvgs[4].props.source).toContain('data-ring-state="running"')
  expect(fgSvgs[5].props.source).toContain('data-ring-state="pending"')
  await fg.unmount()

  // Background waiting: header + step 4 switch to waiting (amber dot ring)
  overrides = { waitingBg: true }
  const bg = await mountCard()
  const bgSvgs = await bg.findAll({ type: 'Svg' })
  expect(bgSvgs[0].props.source).toContain('data-ring-state="waiting"')
  expect(bgSvgs[4].props.source).toContain('data-ring-state="waiting"')
  await bg.unmount()

  // toolrows off falls back to engine rendering
  overrides = {
    parts: { hud: true, pets: true, spinner: true, fold: true, toolrows: false, pet: 'prism' },
  }
  const off = await mountCard()
  expect(await off.find({ type: 'Svg' })).toBeUndefined()
  expect(await off.find({ type: 'Text', text: '3/5 steps' })).toBeUndefined()
  await off.unmount()
})

test('step rows and checklist switch between orange running ring and amber waiting ring across background lifecycle while Spinner keeps crystal', async ($, on) => {
  let agents: Array<{ id: string; status: string }> = []
  let midStepState = ''
  on('clock.now', () => ({ value: 0 }))
  on('agent.list', () => ({ value: agents }))
  on('agent.spawn', () => ({ model: 'sonnet' }))
  on('agent.report', (_, e) => ({ text: e.text }))
  engineAny(on)

  const todoCard = {
    ...ROW,
    component: 'ToolResult',
    props: {
      tool_use_id: 'todo-live',
      tool: 'TodoWrite',
      output: {
        oldTodos: [],
        newTodos: [
          { content: 'Step 1', status: 'completed', activeForm: 'S1' },
          { content: 'Step 2', status: 'in_progress', activeForm: 'S2' },
        ],
      },
      isErrored: false,
    },
  } as const

  on('tool.call', async (_, e) => {
    if (e.tool === 'Monitor') {
      const uiMid = await $.ui.mount(todoCard)
      midStepState = (await uiMid.findAll({ type: 'Svg' }))[0]?.props.source ?? ''
      await uiMid.unmount()
    }
    return { result: { output: 'ok' } }
  })

  // Foreground active: step card shows orange spinning ring + glowing star, while Spinner keeps crystal
  const ui1 = await $.ui.mount(todoCard)
  const s1 = (await ui1.findAll({ type: 'Svg' }))[0]
  expect(s1?.props.isInteractive).toBe(true)
  expect(s1?.props.source).toContain('data-ring-state="running"')
  expect(s1?.props.source).toContain('facet-ring-spin')
  await ui1.unmount()

  const spin = await $.ui.mount({
    plugin: 'facet',
    surface: 'desktop',
    component: 'Spinner',
    props: { word: 'Working', message: null, suffix: '…', mode: 'requesting' },
  })
  const spinSvg = await spin.find({ type: 'Svg' })
  expect(spinSvg?.props.source).not.toContain('data-ring-state')
  expect(spinSvg?.props.source).toContain('animation: turn')
  await spin.unmount()

  // Simulate Monitor background-wait tool in flight
  await $.tool.call({ tool: 'Monitor', input: { description: 'watch', timeout_ms: 1000 }, toolUseId: 'm1' })
  expect(midStepState).toContain('data-ring-state="waiting"')
  expect(midStepState).toContain('facet-ring-wait')

  // Simulate running background agent via agent.list + agent.spawn hook
  agents = [{ id: 'bg-1', status: 'running' }]
  await $.agent.spawn({ prompt: 'background work', description: 'bg' })

  const ui2 = await $.ui.mount(todoCard)
  const s2 = (await ui2.findAll({ type: 'Svg' }))[0]
  expect(s2?.props.isInteractive).toBe(true)
  expect(s2?.props.source).toContain('data-ring-state="waiting"')
  expect(s2?.props.source).toContain('facet-ring-wait')
  await ui2.unmount()

  // When background agent finishes and reports back, step card returns to orange running ring
  agents = [{ id: 'bg-1', status: 'idle' }]
  await $.agent.report({ agentId: 'bg-1', text: 'done' })

  const ui3 = await $.ui.mount(todoCard)
  const s3 = (await ui3.findAll({ type: 'Svg' }))[0]
  expect(s3?.props.source).toContain('data-ring-state="running"')
  await ui3.unmount()
})
