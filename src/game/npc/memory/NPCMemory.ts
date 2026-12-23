import type { NPCAction, NPCBrainState, NPCMemoryEntry } from '../types'

const MAX_MEMORY_ENTRIES = 12

export function rememberAction(
  state: NPCBrainState,
  action: NPCAction,
  at: number,
  note: string
): NPCMemoryEntry[] {
  if (state.action === action) return state.memories
  const entry: NPCMemoryEntry = { at, kind: 'decision', action, note }
  return [...state.memories, entry].slice(-MAX_MEMORY_ENTRIES)
}

export function getRecentActionCount(state: NPCBrainState, action: NPCAction, since: number): number {
  return state.memories.filter(entry => entry.at >= since && entry.action === action).length
}
