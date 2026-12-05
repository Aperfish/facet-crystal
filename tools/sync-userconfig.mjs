// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Modified 2026-12-05: new file. Writes plugin.json's userConfig (the plugin's settings page in
// Desktop) from hooks/settings-schema.js, or with --check says whether it is out of step.
//
//   node tools/sync-userconfig.mjs           rewrite .claude-plugin/plugin.json's userConfig
//   node tools/sync-userconfig.mjs --check   exit 1 when it differs from the table

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { userConfigFields } from '../hooks/settings-schema.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const path = join(root, '.claude-plugin', 'plugin.json')
const manifest = JSON.parse(readFileSync(path, 'utf8'))
const want = userConfigFields()

if (process.argv.includes('--check')) {
  if (JSON.stringify(manifest.userConfig) !== JSON.stringify(want)) {
    console.error('plugin.json userConfig is out of step with hooks/settings-schema.js: run node tools/sync-userconfig.mjs')
    process.exit(1)
  }
  console.log(`plugin.json userConfig matches the table (${Object.keys(want).length} fields)`)
} else {
  writeFileSync(path, `${JSON.stringify({ ...manifest, userConfig: want }, null, 2)}\n`)
  console.log(`wrote ${Object.keys(want).length} userConfig fields to .claude-plugin/plugin.json`)
}
