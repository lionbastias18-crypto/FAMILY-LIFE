export type NPCAction = 'check-child' | 'prepare-care' | 'play' | 'rest' | 'chat'
export type NPCRole = 'mother' | 'father' | 'grandmother'

export type NPCNeeds = {
  hunger: number
  happiness: number
  energy: number
  thirst: number
  hygiene: number
}

export type NPCPersonality = {
  caring: number
  playful: number
  calm: number
  sociable: number
  active: number
}

export type NPCMemoryEntry = {
  at: number
  kind: 'decision' | 'care' | 'interaction'
  action: NPCAction
  note: string
}

export type NPCBrainState = {
  role: NPCRole
  action: NPCAction
  nextDecisionAt: number
  personality: NPCPersonality
  memories: NPCMemoryEntry[]
}

export type FamilyBrainState = {
  mother: NPCAction
  father: NPCAction
  line: string
  nextDecisionAt: number
  motherBrain: NPCBrainState
  fatherBrain: NPCBrainState
}
