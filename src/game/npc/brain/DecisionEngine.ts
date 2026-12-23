import { condition, prioritySelector } from './BehaviorTree'
import { getRecentActionCount } from '../memory/NPCMemory'
import { personalityBias } from '../personality/PersonalitySystem'
import type { NPCAction, NPCBrainState, NPCNeeds } from '../types'

export type DecisionContext = {
  brain: NPCBrainState
  needs: NPCNeeds
  daughterAge: number
  now: number
}

const careDecision = prioritySelector<DecisionContext, NPCAction>(
  condition(ctx => ctx.needs.thirst < 30, 'prepare-care'),
  condition(ctx => ctx.needs.hunger < 32, 'prepare-care'),
  condition(ctx => ctx.needs.hygiene < 28, 'prepare-care'),
  condition(ctx => ctx.needs.energy < 22, 'rest'),
  condition(ctx => ctx.needs.happiness < 38, 'play')
)

export function decideNPCAction(context: DecisionContext): NPCAction {
  const urgent = careDecision(context)
  if (urgent) {
    if (context.brain.role === 'father' && urgent === 'prepare-care' && personalityBias(context.brain.personality, 'caring') < 0.65) return 'check-child'
    return urgent
  }

  const cycle = Math.floor(context.now / 8) % 4
  const routine: NPCAction[] = context.brain.role === 'mother'
    ? ['check-child', 'play', 'chat', 'rest']
    : ['chat', 'play', 'check-child', 'rest']
  let candidate = routine[cycle]
  const recentRepeats = getRecentActionCount(context.brain, candidate, context.now - 24)
  if (recentRepeats >= 2) candidate = routine[(cycle + 1) % routine.length]

  if (candidate === 'play' && personalityBias(context.brain.personality, 'playful') < 0.3) return 'chat'
  if (candidate === 'chat' && personalityBias(context.brain.personality, 'sociable') < 0.25) return 'check-child'
  if (context.daughterAge === 0 && candidate === 'play') return 'check-child'
  return candidate
}
