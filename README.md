# FAMILY LIFE

3D family-life simulation project. The first delivery prioritizes an installable Android foundation.

## Current technical base
- React + TypeScript + Vite
- Three.js reserved for the 3D world
- Capacitor Android packaging
- GitHub Actions debug APK workflow

## Build locally
```bash
npm install
npm run build
npx cap add android
cd android
./gradlew assembleDebug
```

## Download the APK from GitHub Actions
1. Open the repository's **Actions** tab.
2. Select **Build FAMILY LIFE APK**.
3. Open the latest successful run.
4. Download the `FAMILY-LIFE-debug-apk` artifact.

The first APK is a project shell and interface foundation, not the completed game. Gameplay systems will be added and tested incrementally without claiming unfinished features are complete.