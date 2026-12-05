// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-05: declare the shared and local companion modes.
import type { Pet } from '../types'

export const LOCAL_PRISM_PETS: boolean
export const DEFAULT_PET_MODE: Pet
export function resolvePetMode(mode: unknown): Pet
