export type FamilyAction = 'check-child' | 'prepare-care' | 'play' | 'rest' | 'chat'
export type FamilyBrainState = { mother: FamilyAction; father: FamilyAction; line: string; nextDecisionAt: number }

/**
 * Local family behavior planner. It is deliberately deterministic and lightweight:
 * no network calls, hosted model, API key, or background service is required.
 */
export function createFamilyBrain(now = 0): FamilyBrainState {
  return { mother: 'check-child', father: 'check-child', line: '¿Cómo está nuestra pequeña?', nextDecisionAt: now }
}

export function updateFamilyBrain(
  state: FamilyBrainState,
  now: number,
  needs: { hunger: number; happiness: number; energy: number; thirst?: number; hygiene?: number },
  daughterAge: number
): FamilyBrainState {
  if (now < state.nextDecisionAt) return state

  const thirst = needs.thirst ?? 75
  const hygiene = needs.hygiene ?? 75
  let mother: FamilyAction = 'check-child'
  let father: FamilyAction = 'chat'
  let line = 'Estamos aquí contigo.'

  // Care priorities are checked before play and idle family routines.
  if (thirst < 30) {
    mother = 'prepare-care'; father = 'check-child'
    line = 'Voy a buscar algo para que tome. ¿Tienes sed, pequeñita?'
  } else if (needs.hunger < 32) {
    mother = 'prepare-care'; father = 'chat'
    line = 'Prepararé algo rico para comer. Papá nos ayudará.'
  } else if (hygiene < 28) {
    mother = 'prepare-care'; father = 'check-child'
    line = 'Vamos a preparar un baño calentito para quedar cómodas.'
  } else if (needs.energy < 22) {
    mother = 'rest'; father = 'rest'
    line = 'Parece que es hora de descansar un poquito.'
  } else if (needs.happiness < 38) {
    mother = 'play'; father = 'play'
    line = '¡Vamos a jugar juntas! Papá también quiere participar.'
  } else if (daughterAge === 0) {
    const routine = Math.floor(now / 8) % 3
    mother = routine === 0 ? 'check-child' : routine === 1 ? 'prepare-care' : 'rest'
    father = routine === 2 ? 'rest' : 'check-child'
    line = routine === 1 ? 'Voy a revisar que todo esté bien con la bebé.' : routine === 2 ? 'La casa está tranquila; descansemos cerca de ella.' : 'Vamos a ver cómo está nuestra bebé.'
  } else {
    // A gentle routine prevents the parents from repeating one behavior forever.
    const routine = Math.floor(now / 8) % 4
    mother = routine === 0 ? 'check-child' : routine === 1 ? 'play' : routine === 2 ? 'chat' : 'rest'
    father = routine === 0 ? 'chat' : routine === 1 ? 'play' : routine === 2 ? 'check-child' : 'rest'
    line = routine === 1 ? '¡Un ratito de juego en familia!' : routine === 2 ? '¿Qué te gustaría hacer ahora?' : routine === 3 ? 'Tomemos un descanso juntos.' : 'Estamos pendientes de ti.'
  }

  return { mother, father, line, nextDecisionAt: now + 8 }
}
