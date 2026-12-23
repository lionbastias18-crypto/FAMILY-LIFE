import { decideNPCAction } from './DecisionEngine'
import { rememberAction } from '../memory/NPCMemory'
import { createPersonality } from '../personality/PersonalitySystem'
import { normalizeNPCNeeds } from '../needs/NPCNeeds'
import type { FamilyBrainState, NPCAction, NPCBrainState, NPCNeeds, NPCRole } from '../types'

const ACTION_LINES: Record<NPCAction, string> = {
  'check-child': 'Vamos a ver cómo está nuestra pequeña.',
  'prepare-care': 'Voy a preparar lo que necesita.',
  play: '¡Vamos a compartir un ratito de juego!',
  rest: 'Es hora de descansar un poquito.',
  chat: '¿Qué te gustaría hacer ahora?'
}

export function createNPCBrain(role: NPCRole, now = 0): NPCBrainState {
  return {
    role,
    action: role === 'father' ? 'chat' : 'check-child',
    nextDecisionAt: now,
    personality: createPersonality(role),
    memories: []
  }
}

export function updateNPCBrain(
  state: NPCBrainState,
  now: number,
  needs: Partial<NPCNeeds>,
  daughterAge: number,
  decisionInterval = 8
): NPCBrainState {
  if (now < state.nextDecisionAt) return state
  const normalized = normalizeNPCNeeds(needs)
  const action = decideNPCAction({ brain: state, needs: normalized, daughterAge, now })
  const memories = rememberAction(state, action, now, ACTION_LINES[action])
  return { ...state, action, memories, nextDecisionAt: now + decisionInterval }
}

export function createFamilyNPCBrain(now = 0): FamilyBrainState {
  const motherBrain = createNPCBrain('mother', now)
  const fatherBrain = createNPCBrain('father', now)
  return {
    mother: motherBrain.action,
    father: fatherBrain.action,
    line: '¿Cómo está nuestra pequeña?',
    nextDecisionAt: now,
    motherBrain,
    fatherBrain
  }
}

export function updateFamilyNPCBrain(
  state: FamilyBrainState,
  now: number,
  needs: Partial<NPCNeeds>,
  daughterAge: number
): FamilyBrainState {
  if (now < state.nextDecisionAt) return state
  const motherBrain = updateNPCBrain(state.motherBrain, now, needs, daughterAge)
  const fatherBrain = updateNPCBrain(state.fatherBrain, now, needs, daughterAge)
  const line = motherBrain.action === 'prepare-care' || fatherBrain.action === 'prepare-care'
    ? ACTION_LINES['prepare-care']
    : motherBrain.action === 'play' || fatherBrain.action === 'play'
      ? ACTION_LINES.play
      : motherBrain.action === 'rest' && fatherBrain.action === 'rest'
        ? ACTION_LINES.rest
        : ACTION_LINES[motherBrain.action]
  return {
    mother: motherBrain.action,
    father: fatherBrain.action,
    line,
    nextDecisionAt: Math.min(motherBrain.nextDecisionAt, fatherBrain.nextDecisionAt),
    motherBrain,
    fatherBrain
  }
}
