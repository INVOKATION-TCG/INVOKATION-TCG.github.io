# Data Model: Android Native Packaging (`003-capacitor-android`)

## 1. Capacitor Configuration (`apps/client/capacitor.config.ts`)

| Field | Value | Notes |
|-------|-------|-------|
| `appId` | `'io.invokation.tcg'` | Unique Android application ID |
| `appName` | `'INVOKATION TCG'` | Launcher label under app icon |
| `webDir` | `'dist'` | Output directory produced by `vite build` |
| `backgroundColor` | `'#0b1118'` | Eliminates white WebView flash on cold start |
| `android.allowMixedContent` | `false` | All assets served locally over `https://localhost` |

## 2. Native Back-Navigation Priority Chain

Evaluated in order by `registerNativeBridge(controller)`:
1. `snapshot.inspectedCardId !== null` → `controller.inspectCard(null)`
2. `snapshot.selection.kind !== 'IDLE' && snapshot.selection.kind !== 'DISCARD_TO_LIMIT'` → `controller.cancelSelection()`
3. `snapshot.screen === 'MATCH'` → `controller.returnToMenu()`
4. `snapshot.screen === 'MENU'` → `CapApp.exitApp()`

## 3. Bundled Offline Asset Inventory (`android/app/src/main/assets/public/`)

- `index.html` + compiled JS/CSS chunks
- `assets/cards/*.png` (all 62+ clean card frames, deck covers, `Card Reverse.png`, `MAWIIT0035.png`, `colosseum-arena-bg.png`, and 19 `cat-*`/`tab-*`/`type-*`/`civ-*` UI icons)
- `assets/audio/*.wav` (ambient `bgm-arena.wav` + 6 SFX WAVs)
