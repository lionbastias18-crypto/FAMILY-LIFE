import {
  createFamilyNPCBrain,
  updateFamilyNPCBrain,
  type FamilyBrainState,
  type NPCAction
} from './npc'

export type FamilyAction = NPCAction
export type { FamilyBrainState }

/** Backwards-compatible adapter used by HomeScene. */
export function createFamilyBrain(now = 0): FamilyBrainState {
  return createFamilyNPCBrain(now)
}

export function updateFamilyBrain(
  state: FamilyBrainState,
  now: number,
  needs: { hunger: number; happiness: number; energy: number; thirst?: number; hygiene?: number },
  daughterAge: number
): FamilyBrainState {
  // HomeScene can request an action directly during player interactions.
  // Mirror those public actions into each internal brain before its next tick.
  const synchronized: FamilyBrainState = {
    ...state,
    motherBrain: { ...state.motherBrain, action: state.mother },
    fatherBrain: { ...state.fatherBrain, action: state.father }
  }
  return updateFamilyNPCBrain(synchronized, now, needs, daughterAge)
}
