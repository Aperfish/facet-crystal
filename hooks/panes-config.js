// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi
// Modified 2026-12-05: map older pet choices to available art and apply visibility after the companion choice.
// Modified 2026-12-04: new file, Facet's settings as a small JSON text: export and strict import.
// Modified 2026-12-05: blur takes any integer 0–64, as /facet blur does, so an exported config imports.
// Modified 2026-12-05: accent, corner and soundTool, exported and strictly imported.

import { resolvePetMode } from './pet-mode.js'

const PETS = ['prism', 'clawd', 'duo']
const PART_KEYS = ['hud', 'pets', 'spinner', 'fold', 'toolrows']
const KEYS = ['version', 'look', 'parts', 'motion', 'glass', 'blur', 'rim', 'aura', 'sound', 'soundTool', 'accent', 'corner']

/** The settings as JSON. Only switches and a look name: nothing about the person. */
export function exportConfig(config) {
  return JSON.stringify(
    {
      version: 1,
      look: config.look,
      parts: { hud: config.hud, pets: config.pets, spinner: config.spinner, fold: config.fold, toolrows: config.toolrows, pet: resolvePetMode(config.pet) },
      motion: config.motion,
      glass: config.glass,
      blur: config.blur,
      rim: config.rim,
      aura: config.aura,
      sound: config.sound,
      soundTool: config.soundTool,
      accent: config.accent,
      corner: config.corner,
    },
    null,
    2,
  )
}

const onOff = value => (value ? 'on' : 'off')

/**
 * Reads pasted JSON strictly. Returns the /facet argument lines to run, the fields
 * that passed and the ones refused with why. Nothing is run for a field that fails;
 * an unknown field is refused, never ignored.
 */
export function parseConfig(text, looks, rims, accents = [], corners = []) {
  const applied = []
  const rejected = []
  const commands = []
  let data

  try {
    data = JSON.parse(text)
  } catch {
    return { commands, applied, rejected: [{ field: 'JSON', reason: '不是有效的 JSON' }] }
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return { commands, applied, rejected: [{ field: 'JSON', reason: '需要一个对象' }] }
  }
  for (const key of Object.keys(data)) {
    if (!KEYS.includes(key)) rejected.push({ field: key, reason: '未知字段' })
  }
  if ('version' in data && data.version !== 1) rejected.push({ field: 'version', reason: '只支持 1' })

  if ('look' in data) {
    if (typeof data.look === 'string' && looks.includes(data.look)) {
      commands.push(data.look)
      applied.push('look')
    } else rejected.push({ field: 'look', reason: `须是 ${looks.join(' | ')} 之一` })
  }
  if ('parts' in data) {
    const p = data.parts

    if (typeof p !== 'object' || p === null || Array.isArray(p)) {
      rejected.push({ field: 'parts', reason: '需要一个对象' })
    } else {
      for (const key of Object.keys(p)) {
        if (!PART_KEYS.includes(key) && key !== 'pet') rejected.push({ field: `parts.${key}`, reason: '未知字段' })
      }
      if ('pet' in p) {
        if (PETS.includes(p.pet)) {
          commands.push(`pets ${resolvePetMode(p.pet)}`)
          applied.push('parts.pet')
        } else rejected.push({ field: 'parts.pet', reason: `须是 ${PETS.join(' | ')} 之一` })
      }
      for (const key of PART_KEYS) {
        if (!(key in p)) continue
        if (typeof p[key] === 'boolean') {
          commands.push(`${key} ${onOff(p[key])}`)
          applied.push(`parts.${key}`)
        } else rejected.push({ field: `parts.${key}`, reason: '须是 true 或 false' })
      }
    }
  }
  for (const key of ['motion', 'sound']) {
    if (!(key in data)) continue
    if (typeof data[key] === 'boolean') {
      commands.push(`${key} ${onOff(data[key])}`)
      applied.push(key)
    } else rejected.push({ field: key, reason: '须是 true 或 false' })
  }
  if ('glass' in data) {
    if (Number.isInteger(data.glass) && data.glass >= 10 && data.glass <= 90) {
      commands.push(`glass ${data.glass}`)
      applied.push('glass')
    } else rejected.push({ field: 'glass', reason: '须是 10 到 90 的整数' })
  }
  if ('rim' in data) {
    if (typeof data.rim === 'string' && rims.includes(data.rim)) {
      commands.push(`rim ${data.rim}`)
      applied.push('rim')
    } else rejected.push({ field: 'rim', reason: `须是 ${rims.join(' | ')} 之一` })
  }
  if ('aura' in data) {
    if (Number.isInteger(data.aura) && data.aura >= 0 && data.aura <= 100) {
      commands.push(`aura ${data.aura}`)
      applied.push('aura')
    } else rejected.push({ field: 'aura', reason: '须是 0 到 100 的整数' })
  }
  if ('blur' in data) {
    if (Number.isInteger(data.blur) && data.blur >= 0 && data.blur <= 64) {
      commands.push(`blur ${data.blur}`)
      applied.push('blur')
    } else rejected.push({ field: 'blur', reason: '须是 0 到 64 的整数' })
  }

  if ('soundTool' in data) {
    if (typeof data.soundTool === 'boolean') {
      commands.push(`sound tool ${onOff(data.soundTool)}`)
      applied.push('soundTool')
    } else rejected.push({ field: 'soundTool', reason: '须是 true 或 false' })
  }
  if ('accent' in data) {
    if (typeof data.accent === 'string' && accents.includes(data.accent)) {
      commands.push(`accent ${data.accent}`)
      applied.push('accent')
    } else rejected.push({ field: 'accent', reason: `须是 ${accents.join(' | ')} 之一` })
  }
  if ('corner' in data) {
    if (typeof data.corner === 'string' && corners.includes(data.corner)) {
      commands.push(`corner ${data.corner}`)
      applied.push('corner')
    } else rejected.push({ field: 'corner', reason: `须是 ${corners.join(' | ')} 之一` })
  }

  return { commands, applied, rejected }
}

/** One line for the toast after an import. */
export function importSummary(result) {
  const done = result.applied.length > 0 ? `已应用：${result.applied.join('、')}` : '没有应用任何字段'
  const no = result.rejected.length > 0 ? `；已拒绝：${result.rejected.map(r => `${r.field}（${r.reason}）`).join('、')}` : ''

  return done + no
}
