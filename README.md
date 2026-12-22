# FAMILY-LIFE

FAMILY-LIFE is a 3D family-life simulation for Android and web. The player can experience family life through first-person gameplay, care interactions, a growing daughter character, and an explorable home.

## Technical foundation
- React + TypeScript + Vite
- Three.js for the 3D world and character scenes
- Rapier 3D for physics
- Capacitor for Android packaging
- GitHub Actions for debug APK builds

## Main story scenes

The opening story is connected in this order:
1. Gender reveal — the family discovers they are welcoming a girl.
2. Birth — the hospital room introduces the newborn and her parents.
3. Hospital departure — a cinematic trip from the hospital to the family home.
4. Naming — the family chooses the baby's name after birth.
5. First night at home — a dedicated nursery milestone before free exploration.
6. First birthday — triggered by the daughter's first in-game birthday from the family calendar.

The milestone rooms use the shared Rapier character controller for movement and collision. The hospital and home retain their existing Rapier-based gameplay; the hospital departure remains a guided cinematic.

## Gameplay systems

### Family and daughter growth
- A daughter character grows automatically from newborn to age 18.
- Age stages are labeled as: newborn (0), baby/crawling (1), first steps (2), early childhood (3–4), childhood (5–9), preadolescence (10–14), and adolescence (15–18).
- The daughter's first-person POV adapts its camera height and movement to her age.
- The daughter's POV includes subtle movement sway and reduced touch-look sensitivity; the mother's camera controls remain separate.

### Home and family interactions
- An explorable 3D family home.
- Baby-care and family interactions, including carrying, feeding, and care routines.
- Kitchen interactions and household objects.
- Family members and pets with procedural movement and idle animations.
- Mother and father use subtle breathing and upper-body movement; the daughter has age-aware actions such as walking, running, playing, sitting, and sleeping.

## Work in progress
- Validate all six story transitions and saved progress on Android.
- Finish character animation polish and test the baby and daughter rigs in every camera mode.
- Expand and validate Rapier collision coverage in all interactive locations.
- Build and test the Android APK on supported devices.

Features listed as work in progress should not be considered complete until they have been tested in-game and on supported Android devices.

## Build locally

```bash
npm install
npm run build
npx cap add android
cd android
./gradlew assembleDebug
```

If the Android platform has already been added, skip `npx cap add android` and run the Gradle build from the existing `android` directory.

## Download the APK from GitHub Actions

1. Open the repository's **Actions** tab.
2. Select **Build FAMILY LIFE APK**.
3. Open the latest successful run.
4. Download the `FAMILY-LIFE-debug-apk` artifact.

The APK is a development build. Check the workflow result and test the installed app before treating a change as validated.
