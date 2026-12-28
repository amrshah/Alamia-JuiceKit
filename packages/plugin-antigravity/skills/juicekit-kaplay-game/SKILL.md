---
name: juicekit-kaplay-game
description: Create or port zero-refactor KAPLAY.js v3001 games using JuiceKit JS, @alamiasoft/juicekit-kaplay, @alamiasoft/juicekit-shell-core (or Pro @alamiasoft/juicekit-shell), GEC v1.1 executable experience shells, docked HUD, inputProfile, and vertical swipe-feed lifecycle hooks (GAMEPAD.win / Google AI Studio / Claude / ChatGPT).
---

# JuiceKit + KAPLAY.js 1-2-3 Game Builder Skill (GEC v1.1)

Canonical live URL: `https://juicekit.gamepad.win/SKILL-KAPLAY.md`

Use this skill whenever creating a new KAPLAY.js game or exporting a game from Google AI Studio, ChatGPT, Claude, or Codex so it drops directly into **JuiceKit Showcase**, **play.gamepad.win**, and **Android Play Store Capacitor builds** with **zero refactoring**.

---

## Step 1 — Scaffold or Register (Zero Boilerplate)

- **Standalone project (recommended for new games):**
  ```bash
  npx @alamiasoft/juicekit-cli create --starter platformer-kaplay --name my-game
  npm install @alamiasoft/juicekit-kaplay @alamiasoft/juicekit-shell-core
  # Pro Store/Meta projects also install @alamiasoft/juicekit-shell
  ```
- **Adding to `apps/demo-arcade-pack` (multi-game showcase):**
  1. Place the game factory in `src/games/<camelName>.ts` exporting `create<PascalName>Config()`.
  2. Register a lazy dynamic `import()` entry in `src/registry.ts`.
  3. Always mount via `mountKaplayAdapter(args, { width, height, background, maxPixelDensity })` and return `createKaplayAdapterHandle(k, { ... })` from `src/kaplay-bridge.ts`.

---

## Step 2 — Mandatory Zero-Refactor Contract (GEC v1.1)

1. **Always use `@alamiasoft/juicekit-kaplay` (`>= 0.1.1`) — NEVER bare `kaplay({...})`:**
   ```ts
   import kaplay from 'kaplay';
   import {
     attachOneWayPlatformPhysics,
     computeResponsiveStage,
     createKaplayJuicePlugin,
   } from '@alamiasoft/juicekit-kaplay';

   const k = kaplay({
     canvas,
     root: canvas.parentElement || undefined,
     global: false,
     width: 480,
     height: 720,
     letterbox: true,
     debug: false,
     focus: false,
     loadingScreen: false,
     pixelDensity: Math.min(window.devicePixelRatio || 1, 2),
     plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: 480, height: 720 })],
   });
   ```

2. **Executable Experience Shell (NEVER skip straight to gameplay on cold start):**
   Declare BOTH `experienceMode` and `inputProfile` in `JuiceUI.createExperienceContract`:
   ```ts
   const contract = JuiceUI.createExperienceContract({
     gameId: 'my-game',
     title: 'My Game',
     profile: 'arcade-meta',       // 'arcade-meta' | 'daily-puzzle' | 'card-table' | 'kids-safe' | 'minimal-ad'
     experienceMode: 'arcade-meta', // 'arcade' (Free) | 'arcade-meta' (Pro) | 'custom'
     inputProfile: 'direct-touch',  // 'direct-touch' | 'dpad-action' | 'hybrid'
     totalLevels: 8,
   });
   ```
   - **Free / MIT (`@alamiasoft/juicekit-shell-core`):** Call `mountArcadeShell(...)` for **Splash (first-paint hold + tap-to-skip) → Home (`Play` / `Settings`) → Gameplay**.
   - **Pro (`@alamiasoft/juicekit-shell`):** Call `mountProExperienceShell(...)` for **Splash → Home (`Play` / `Continue Level N`, Coins, Stars) → UTC Daily Reward (auto-hidden on `kids-safe`) → Level Select → Gameplay → Victory**, plus `mountTelemetryStrip` for critical mobile stats.
   - **NEVER fake a splash** with a 900ms timer that immediately launches Stage 1 behind WebView startup. Wait for user `Play` (which also unlocks Web Audio cleanly!).

3. **Adaptive Controls (`inputProfile` — NO clutter on tap-first games):**
   - `'direct-touch'` (aim/tap/drag/match-3/cards): **hide** on-screen D-pad/buttons by default; put an `"On-Screen Controls"` toggle inside `SettingsDrawer({ showTouchControls: false, ... })` so players can opt in.
   - `'dpad-action'` (platformers/arcade movement): **show** compact touch controls (`>= 44×44px`) by default, toggleable in Settings.
   - `'hybrid'`: direct canvas touch + minimal action chips.

4. **Docked Non-Overlapping HUD (Zero Fixed-Position Collisions):**
   - **DO NOT** rely on `JuiceUI.wire(Juice)` floating `position: fixed` over your stage chip or `⚙`/`⏸` buttons with guessed `padding-top: 64px` offsets.
   - Mount `ScoreComboHud` + `HealthStaminaBar` inside a real flex header container:
     ```ts
     JuiceUI.wire(Juice, document.getElementById('hud-slot'), {
       docked: true,
       hpLabel: 'Orbs',
     });
     ```
   - Use a **non-overlapping flex column** (`height: 100dvh; overflow: hidden`):
     1. `.top-bar` (`flex-shrink: 0`): Row 1 = `#hud-slot` (docked `Score` + `Vitals`), Row 2 = stage chip + `⚙` / `⏸` buttons.
     2. `#mobile-telemetry` (`flex-shrink: 0`, visible `< 920px`): compact pill strip exposing critical objective/weapon/relic counters that live in desktop side panels so **zero gameplay info disappears on mobile**.
     3. `.stage-row` (`flex: 1; min-height: 0`): playable canvas (keep top dead-space tight, no oversized unused top border band).
     4. `.touch-bar` (`flex-shrink: 0`, `hidden` when `inputProfile !== 'dpad-action'` unless enabled in Settings; always hidden on `@media (pointer: fine) and (min-width: 920px)`).

5. **Audio Loudness Mastering (Do NOT lower gains below audible mobile levels):**
   - JuiceKit `>= 0.1.1` sets `AudioEngine` defaults to `masterVolume: 1`, `sfxVolume: 1`, `musicVolume: 0.85` (peak clamped `<= 0.85`), and `ProgressStore` defaults `sfxVolume: 0.85`, with `ProceduralMusicLoop` routed through a `DynamicsCompressorNode` limiter. Do not hardcode `sfxVolume: 0.35`.

6. **Route lifecycle, feel, and input through `k.juice`:**
   - Frame delta: `const dt = k.juice.stepDt();` (clamped `<= 0.05s`, returns `0` during pause or hit-stop).
   - Coordinate projection: `k.juice.toScreen(entity.pos)`.
   - Unified input: `k.juice.input()`.
   - Juice FX: `k.juice.score(...)`, `k.juice.damage(...)`, `k.juice.hitstop(ms)`, `k.juice.shake(intensity)`, `k.juice.burst(pos, opts)`.
   - Always attach `k.opacity(1)` on any KAPLAY entity whose `.opacity` will be changed later.
   - Keep `viewport-fit=cover`, `>= 44×44px` touch targets, `try/catch` around `setPointerCapture`, procedural Canvas sprites, `@layer theme, base, components, utilities, juicekit;`, and `@media (prefers-reduced-motion: reduce)`.

7. **Vertical Swipe-Feed Ready (`play.gamepad.win` / TikTok-style feeds):**
   - `createKaplayJuicePlugin` (`>= 0.1.1`) automatically handles `modal:open`, `modal:close`, `feed:engage`, `feed:disengage`, `feed:pause`, and `feed:resume` with modal precedence and key-state clearing. Do not swallow `feed:*` events.

---

## Step 3 — Verify & Export (Including Runtime QA & Android APK/AAB)

```bash
# Static audit + GEC journey + DOM checks (MUST pass Grade S >= 95/100)
npx @alamiasoft/juicekit-cli verify --dir dist --out verify-report.json

# Export portable wrapper for GAMEPAD.win feed or standalone PWA
npx @alamiasoft/juicekit-cli export --target gamepad-win --dir dist --id my-game --title "My Game"
npx @alamiasoft/juicekit-cli export --target pwa --dir dist --id my-game --title "My Game"

# Package native offline Android Capacitor wrapper (Free vs Pro side-by-side)
node scripts/package-android-capacitor.mjs --game my-game --tier pro --title "My Game" --package-id com.studio.mygame --orientation portrait
```

---

## Copy-Paste Prompt for Google AI Studio, ChatGPT & Claude

```text
Follow https://juicekit.gamepad.win/SKILL-KAPLAY.md strictly (GEC v1.1).
Build a KAPLAY.js v3001 game using @alamiasoft/juicekit-kaplay (>= 0.1.1) and real JuiceKit runtime (Juice, JuiceUI, @alamiasoft/juicekit-shell-core, and @alamiasoft/juicekit-shell for Pro arcade-meta).

Rules:
1. Do NOT call bare kaplay({...}) without createKaplayJuicePlugin({ juice: Juice, flow, width, height }).
2. Use an EXECUTABLE experience shell: mountArcadeShell (Free 'arcade') or mountProExperienceShell (Pro 'arcade-meta': Splash hold -> Home Play/Continue -> UTC Daily Reward -> Level Select -> Play). Do NOT jump straight from a short splash timer into gameplay.
3. Declare inputProfile: 'direct-touch' (tap/drag games — hide on-screen buttons by default behind SettingsDrawer showTouchControls) or 'dpad-action' (platformers — show compact touch controls by default).
4. Dock JuiceUI.wire(Juice, document.getElementById('hud-slot'), { docked: true, hpLabel }) inside Row 1 of a flex header; place stage chip and ⚙/⏸ in Row 2 so Score/Vitals NEVER overlap buttons on 360-420px phones.
5. Add a compact #mobile-telemetry pill strip (< 920px) so critical stats (objective counter, active weapon/mod, relics) are never hidden on mobile.
6. Keep vertical swipe-feed events intact (feed:engage, feed:disengage, feed:pause, feed:resume), >= 44px touch targets, try/catch around setPointerCapture, viewport-fit=cover, procedural Canvas sprites, and prefers-reduced-motion support.
7. Keep audio loud and crisp (sfxVolume >= 0.85 default, master limiter via ProceduralMusicLoop).
8. Must pass static audit Grade S (>= 95/100) AND zero bounding-box HUD overlaps at 390×844.
```
