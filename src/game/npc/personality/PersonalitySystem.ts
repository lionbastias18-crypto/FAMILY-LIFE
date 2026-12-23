import type { NPCPersonality, NPCRole } from '../types'

export const DEFAULT_PERSONALITIES: Record<NPCRole, NPCPersonality> = {
  mother: { caring: 0.95, playful: 0.55, calm: 0.7, sociable: 0.65, active: 0.55 },
  father: { caring: 0.72, playful: 0.82, calm: 0.55, sociable: 0.8, active: 0.75 },
  grandmother: { caring: 0.9, playful: 0.45, calm: 0.95, sociable: 0.7, active: 0.3 }
}

export function createPersonality(role: NPCRole, overrides: Partial<NPCPersonality> = {}): NPCPersonality {
  return { ...DEFAULT_PERSONALITIES[role], ...overrides }
}

export function personalityBias(personality: NPCPersonality, trait: keyof NPCPersonality): number {
  const value = personality[trait]
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0.5))
}
