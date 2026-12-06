// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (long code-block fold and its labels, host-workbench-enhancer.js)
// Modified 2026-12-04: new file; finds the long fenced blocks of a reply's markdown
// and folds them to their first lines, for the AssistantMessage hook in transcript.tsx.
// Modified 2026-12-05: a breathing ring on the running dot, a hover group per fold bar,
// Modified 2026-12-06: text in the language chosen with /facet lang (hooks/i18n.js).
// and long Glob and WebFetch results fold too.

import { tr } from './i18n.js'

/** Prism's MIN_CODE_FOLD_LINES: a block this long or longer gets the fold pill. */
export const MIN_FOLD_LINES = 48

/** Prism folds a block to 156px; at its 19.5px code line that is 8 lines. */
export const FOLDED_LINES = 8

/**
 * The pill's mark color per palette: between the dark and light accents of
 * each (palettes.js roles), so it reads on either mode.
 */
export const FOLD_ACCENT = { obsidian: '#4f86e8', warm: '#cc6a48' }

const OPEN = /^ {0,3}(`{3,}|~{3,})(.*)$/

/**
 * Splits a reply's markdown around its long top-level fenced blocks: a fence at
 * the start of a line, closed, with at least MIN_FOLD_LINES lines between its
 * fences. Everything else, short fences included, stays in the text pieces.
 */
export function foldPlan(text) {
  const lines = text.split('\n')
  const plan = []
  let prose = []
  let index = 0
  let i = 0

  const flush = () => {
    if (prose.join('').trim() !== '') {
      plan.push({ kind: 'text', text: prose.join('\n') })
    }
    prose = []
  }

  while (i < lines.length) {
    const open = OPEN.exec(lines[i])

    if (open === null || (open[1][0] === '`' && open[2].includes('`'))) {
      prose.push(lines[i])
      i += 1
      continue
    }
    const mark = open[1]  // a longer fence (4+) nests shorter ones: only a run as long closes it
    const close = new RegExp(`^ {0,3}${mark[0] === '`' ? '`' : '~'}{${mark.length},}\\s*$`)
    let j = i + 1

    while (j < lines.length && !close.test(lines[j])) {
      j += 1
    }
    if (j >= lines.length) {
      // Unclosed (still streaming): leave it to the engine as it is.
      prose.push(...lines.slice(i))
      break
    }
    const body = lines.slice(i + 1, j)

    if (body.length < MIN_FOLD_LINES) {
      prose.push(...lines.slice(i, j + 1))
    } else {
      flush()
      plan.push({
        kind: 'code',
        index,
        language: open[2].trim().split(/\s+/)[0].toLowerCase(),
        open: lines[i],
        body,
        close: lines[j],
      })
      index += 1
    }
    i = j + 1
  }
  flush()

  return plan
}

/** The fenced block as markdown, whole or cut to its first FOLDED_LINES lines. */
export function fenceText(block, isFolded) {
  const body = isFolded ? [...block.body.slice(0, FOLDED_LINES), '⋯'] : block.body

  return [block.open, ...body, block.close].join('\n')
}

/** Prism's zh-CN pill labels: `折叠 (N行)` while open, `展开 (N行)` while folded. */
export function foldLabel(block, isFolded) {
  return tr(isFolded ? '展开 ({n}行)' : '折叠 ({n}行)', { n: block.body.length })
}

/** Prism's label with the language in front: `ts · 折叠 (60行)`. */
export function foldBadge(block) {
  return block.language === '' ? '' : block.language
}

/** Remembers `id` in `set`, dropping the oldest past `cap` so a long session stays small. */
export function remember(set, id, cap = 200) {
  set.delete(id)
  set.add(id)
  while (set.size > cap) {
    set.delete(set.values().next().value)
  }
}

/** Tool output this long (lines) gets Prism's fold. */
export const OUTPUT_FOLD_LINES = 80
export const OUTPUT_SHOWN_LINES = 12

/** The text cut to its first lines with a note, or null when it is short. */
export function foldOutput(text) {
  const lines = text.split('\n')

  if (lines.length < OUTPUT_FOLD_LINES) {
    return null
  }

  return {
    count: lines.length,
    folded: [...lines.slice(0, OUTPUT_SHOWN_LINES), tr('⋯ 另有 {n} 行', { n: lines.length - OUTPUT_SHOWN_LINES })].join('\n'),
  }
}

/** `850ms`, `2.4s`, `1m 5s`. */
export function elapsed(ms) {
  if (ms < 1000) return `${Math.round(ms)}ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`

  return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`
}

/**
 * Prism's crystal as a status dot: a small faceted gem. While running, the gem sits a
 * little smaller inside a ring that breathes (CSS, stilled under reduced motion).
 */
export function dotSvg(color, isRunning = false) {
  const gem = `<polygon points="5,0.5 9.5,5 5,9.5 0.5,5" fill="${color}"/><polygon points="5,0.5 9.5,5 5,5" fill="#ffffff" opacity="0.35"/>`

  if (!isRunning) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10">${gem}</svg>`
  }
  const style =
    '<style>.facet-breath{transform-origin:5px 5px;transform-box:view-box;animation:facet-breath 1.6s ease-in-out infinite}' +
    '@keyframes facet-breath{0%,100%{opacity:.2;transform:scale(.72)}50%{opacity:.85;transform:scale(1)}}' +
    '@media (prefers-reduced-motion: reduce){.facet-breath{animation:none;opacity:.5}}</style>'

  return `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10">${style}<circle class="facet-breath" cx="5" cy="5" r="4.4" fill="none" stroke="${color}" stroke-width="0.9"/><g transform="translate(5 5) scale(0.62) translate(-5 -5)">${gem}</g></svg>`
}

/**
 * A hover group's name for one fold bar: short (the engine takes 1 to 64
 * characters) and its own, so hovering one bar never lights another message's.
 */
export function hoverScope(id) {
  let h = 5381
  for (let i = 0; i < id.length; i++) h = ((h * 33) ^ id.charCodeAt(i)) >>> 0

  return `facet-fold-${h.toString(36)}`
}

/**
 * The foldable text of a tool's result and a way to put cut text back, for Bash
 * (stdout), Read (file.content), Grep (content), Glob (filenames, one a line),
 * WebFetch (result) and MCP tools (a string, or the first text block); null for
 * any other shape, which the engine draws as it is.
 */
export function outputText(tool, output) {
  if (typeof output === 'string') {
    return tool.startsWith('mcp__') || tool === 'WebFetch' || tool === 'Glob' ? { text: output, withText: text => text } : null
  }
  if (output === null || typeof output !== 'object') return null
  if (tool === 'Glob' && Array.isArray(output.filenames) && output.filenames.every(f => typeof f === 'string')) {
    return { text: output.filenames.join('\n'), withText: text => ({ ...output, filenames: text.split('\n') }) }
  }
  if (tool === 'WebFetch' && typeof output.result === 'string') {
    return { text: output.result, withText: text => ({ ...output, result: text }) }
  }
  if (tool === 'Bash' && typeof output.stdout === 'string') {
    return { text: output.stdout, withText: text => ({ ...output, stdout: text }) }
  }
  if (tool === 'Read' && output.type === 'text' && typeof output.file?.content === 'string') {
    return { text: output.file.content, withText: text => ({ ...output, file: { ...output.file, content: text } }) }
  }
  if (tool === 'Grep' && typeof output.content === 'string') {
    return { text: output.content, withText: text => ({ ...output, content: text }) }
  }
  if (tool.startsWith('mcp__') && Array.isArray(output.content)) {
    const at = output.content.findIndex(block => block?.type === 'text' && typeof block.text === 'string')

    if (at >= 0) {
      return {
        text: output.content[at].text,
        withText: text => ({
          ...output,
          content: output.content.map((block, i) => (i === at ? { ...block, text } : block)),
        }),
      }
    }
  }

  return null
}
