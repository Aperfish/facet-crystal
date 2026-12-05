// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi
// Modified 2026-12-04: new file. A surface module that counts the prompt cache's time left,
// once a second, from the expiry the usage pane hands it.

import type { ClientModule } from 'claude-code'

/** Props: the cache's expiry in epoch milliseconds, or null where nothing is cached. */
type Props = { expiresAt: number | null } | null

const PanesTtl: ClientModule<Props, number> = (props, surface) => {
  const { Text } = surface.elements

  if (surface.state === undefined) {
    surface.setState(0)
    surface.every(1000, () => surface.setState((surface.state ?? 0) + 1))
  }
  const at = props?.expiresAt ?? null

  if (at === null) {
    return <Text dimColor>缓存：暂无</Text>
  }
  const left = Math.ceil((at - Date.now()) / 1000)

  if (left <= 0) {
    return <Text dimColor>缓存已过期</Text>
  }

  return <Text dimColor>{`缓存剩余 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</Text>
}

export default PanesTtl
