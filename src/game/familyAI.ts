export type FamilyAction = 'check-child' | 'prepare-care' | 'play' | 'rest' | 'chat'
export type FamilyBrainState = { mother: FamilyAction; father: FamilyAction; line: string; nextDecisionAt: number }

/** Lightweight deterministic family AI. Runs locally; no network, model API, or background service. */
export function createFamilyBrain(now = 0): FamilyBrainState {
  return { mother: 'check-child', father: 'chat', line: '¿Cómo está nuestra pequeña?', nextDecisionAt: now }
}

export function updateFamilyBrain(
  state: FamilyBrainState,
  now: number,
  needs: { hunger: number; happiness: number; energy: number },
  daughterAge: number
): FamilyBrainState {
  if (now < state.nextDecisionAt) return state
  let mother: FamilyAction = 'check-child'
  let father: FamilyAction = 'chat'
  let line = 'Estamos aquí contigo.'
  if (needs.hunger < 35) {
    mother = 'prepare-care'; father = 'chat'; line = 'Voy a preparar algo para comer.'
  } else if (needs.happiness < 38) {
    mother = 'play'; father = 'play'; line = '¿Jugamos un ratito?'
  } else if (needs.energy < 24) {
    mother = 'rest'; father = 'rest'; line = 'Vamos a descansar un poco.'
  } else if (daughterAge === 0) {
    mother = 'check-child'; father = 'check-child'; line = 'Vamos a ver cómo está la bebé.'
  } else {
    const choice = Math.floor(now / 5) % 3
    mother = choice === 0 ? 'check-child' : choice === 1 ? 'play' : 'chat'
    father = choice === 0 ? 'chat' : choice === 1 ? 'play' : 'rest'
    line = choice === 1 ? '¡Hora de jugar en familia!' : '¿Qué hacemos ahora?'
  }
  return { mother, father, line, nextDecisionAt: now + 8 }
}
