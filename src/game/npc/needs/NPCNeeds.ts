import type { NPCNeeds } from '../types'

export const DEFAULT_NPC_NEEDS: NPCNeeds = {
  hunger: 75, happiness: 75, energy: 80, thirst: 80, hygiene: 80
}

export function normalizeNPCNeeds(input: Partial<NPCNeeds>): NPCNeeds {
  const clamp = (value: number | undefined, fallback: number) =>
    Number.isFinite(value) ? Math.max(0, Math.min(100, value as number)) : fallback
  return {
    hunger: clamp(input.hunger, DEFAULT_NPC_NEEDS.hunger),
    happiness: clamp(input.happiness, DEFAULT_NPC_NEEDS.happiness),
    energy: clamp(input.energy, DEFAULT_NPC_NEEDS.energy),
    thirst: clamp(input.thirst, DEFAULT_NPC_NEEDS.thirst),
    hygiene: clamp(input.hygiene, DEFAULT_NPC_NEEDS.hygiene)
  }
}

export function getNeedUrgency(needs: NPCNeeds): number {
  return Math.max(
    (100 - needs.thirst) * 1.15,
    (100 - needs.hunger) * 1.1,
    (100 - needs.hygiene) * 0.9,
    (100 - needs.energy) * 0.95,
    (100 - needs.happiness) * 0.8
  )
}
