# FAMILY LIFE NPC AI

This folder contains the lightweight, local NPC decision foundation.

## Modules

- `types.ts`: shared NPC actions, needs, personality, memory and brain state types.
- `needs/NPCNeeds.ts`: safe defaults, clamping and need urgency helpers.
- `personality/PersonalitySystem.ts`: role-based personality profiles.
- `memory/NPCMemory.ts`: bounded short-term decision memory (last 12 action changes).
- `brain/BehaviorTree.ts`: small priority-selector behavior-tree primitives.
- `brain/DecisionEngine.ts`: priority rules and routine selection.
- `brain/NPCBrain.ts`: individual NPC and family brain lifecycle.
- `index.ts`: public module exports.

## Runtime characteristics

The system is deterministic and local: no API key, network request, hosted LLM, or new npm dependency is required. Decisions are evaluated on the existing eight-second family decision interval, not every render frame. Memory is currently session-only and bounded to 12 entries per NPC.

## Integration

`src/game/familyAI.ts` remains as a compatibility adapter so the existing `HomeScene.tsx` import and interaction events continue to work. Visual navigation, Rapier character controllers, animation mapping, persistent memory and an in-game visual editor are separate future integration steps; this foundation does not claim those are complete.
