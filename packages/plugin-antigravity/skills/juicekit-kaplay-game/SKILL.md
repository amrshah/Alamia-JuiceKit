---
name: juicekit-kaplay-game
description: Create or port zero-refactor KAPLAY.js v3001 games using JuiceKit JS, @alamiasoft/juicekit-kaplay, @alamiasoft/juicekit-shell-core, GEC v1.0, and vertical swipe-feed lifecycle hooks (GAMEPAD.win / Google AI Studio / Claude / ChatGPT).
---

# JuiceKit + KAPLAY.js 1-2-3 Game Builder Skill

Canonical live URL: `https://juicekit.gamepad.win/SKILL-KAPLAY.md`

Use this skill whenever creating a new KAPLAY.js game or exporting a game from Google AI Studio, ChatGPT, Claude, or Codex so it drops directly into **JuiceKit Showcase** and **play.gamepad.win** with **zero refactoring**.

---

## Step 1 — Scaffold or Register (Zero Boilerplate)

- **Standalone project (recommended for new games):**
  ```bash
  npx @alamiasoft/juicekit-cli create --starter platformer-kaplay --name my-game
  npm install @alamiasoft/juicekit-kaplay @alamiasoft/juicekit-shell-core
  ```
- **Adding to `apps/demo-arcade-pack` (multi-game showcase):**
  1. Place the game factory in `src/games/<camelName>.ts` exporting `create<PascalName>Config()`.
  2. Register a lazy dynamic `import()` entry in `src/registry.ts`.
  3. Always mount via `mountKaplayAdapter(args, { width, height, background, maxPixelDensity })` and return `createKaplayAdapterHandle(k, { ... })` from `src/kaplay-bridge.ts`.

---

## Step 2 — Mandatory Zero-Refactor Contract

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
   *Or call `mountKaplayAdapter` + `createKaplayAdapterHandle` when targeting `apps/demo-arcade-pack`.*

2. **Never invent a parallel shell (`juicekit-plus`) or copy Pro JS files:**
   - Use real Free runtime: `Juice.init`, `JuiceUI.wire`, `JuiceUI.createExperienceContract`, `JuiceUI.createExperience`, `SmartPreloader`, `SettingsDrawer`, `PauseOverlay`, `VictoryModal`, `AchievementToast`, and `Juice.revive.show`.
   - Use `@alamiasoft/juicekit-shell-core` for `StageController`, `ObjectPool`, `HapticsManager`, `BackStackManager`, `I18nManager`, and `mountShell`.
   - Keep zero-dep Free bundles clean (`tokens.css`, `juicekit-ui.css`, `juicekit.min.js`, `juicekit-ui.min.js`).

3. **Route lifecycle, feel, and input through `k.juice`:**
   - Frame delta: `const dt = k.juice.stepDt();` (clamped `<= 0.05s`, returns `0` during pause or hit-stop).
   - Coordinate projection: `k.juice.toScreen(entity.pos)` (exact letterbox-safe viewport coordinates for HUD popups & `flyCoins`).
   - Unified input: `k.juice.input()` (merges window keyboard fallback, `TouchGesturePad`, and Gamepad API).
   - Juice FX: `k.juice.score(...)`, `k.juice.damage(...)`, `k.juice.hitstop(ms)`, `k.juice.shake(intensity)`, `k.juice.burst(pos, opts)`.
   - Platformers: `attachOneWayPlatformPhysics(entity, 'platform')` and `computeResponsiveStage({ mode: 'letterbox' | 'expand-safe' | 'adaptive-grid', ... })`.
   - Always attach `k.opacity(1)` on any KAPLAY entity whose `.opacity` will be changed later (e.g., frozen enemies or blink invulnerability).
   - Use procedural Canvas sprites with gradients/outlines (zero fragile external image URLs).

4. **Non-Overlapping 3-Band Responsive Shell (Grade S Mobile Layout):**
   - Wrap `#game-shell` as a `display: flex; flex-direction: column; height: 100dvh; overflow: hidden;` layout:
     1. Top HUD bar (`.top-bar`, `flex-shrink: 0; min-height: 54px; justify-content: center;`) for floor/stage chip (`max-width: min(34vw, 240px)`), timer, Settings, and Pause, with `@media (max-width: 900px) { .top-bar { padding-top: calc(var(--j-safe-top, 0px) + 64px); } }` so narrow embeds and split-screen tablets clear `JuiceUI.wire`'s fixed top HUD.
     2. Playable stage row (`.stage-row`, `flex: 1; min-height: 0`) framing the canvas with optional desktop side rails (`>= 920px`).
     3. Static bottom touch control deck (`.touch-bar`, `flex-shrink: 0`, hidden on `@media (pointer: fine) and (min-width: 920px)`).
   - Keep all interactive touch buttons and thumbstick knobs `>= 44×44px` (`52×52px` recommended), wrap `setPointerCapture(e.pointerId)` in `try/catch`, declare `viewport-fit=cover`, `@layer theme, base, components, utilities, juicekit;`, and `@media (prefers-reduced-motion: reduce)`.

5. **Vertical Swipe-Feed Ready (`play.gamepad.win` / TikTok-style feeds):**
   - `createKaplayJuicePlugin` (`>= 0.1.1`) automatically subscribes to `modal:open`, `modal:close`, `feed:engage`, `feed:disengage`, `feed:pause`, and `feed:resume` with modal precedence and automatic key-state clearing on pause.
   - Do not swallow `feed:*` events or override `window.postMessage` host commands.

---

## Step 3 — Verify & Export

```bash
# Static audit + GEC journey + optional Playwright Chromium DOM verification (MUST pass Grade S >= 95/100)
npx @alamiasoft/juicekit-cli verify --dir dist --out verify-report.json

# Export portable wrapper for GAMEPAD.win feed or standalone PWA
npx @alamiasoft/juicekit-cli export --target gamepad-win --dir dist --id my-game --title "My Game"
npx @alamiasoft/juicekit-cli export --target pwa --dir dist --id my-game --title "My Game"
```

---

## Copy-Paste Prompt for Google AI Studio, ChatGPT & Claude

```text
Follow https://juicekit.gamepad.win/SKILL-KAPLAY.md strictly.
Build a KAPLAY.js v3001 game using @alamiasoft/juicekit-kaplay (>= 0.1.1) and real JuiceKit Free runtime (Juice, JuiceUI, @alamiasoft/juicekit-shell-core).

Rules:
1. Do NOT call bare kaplay({...}) without createKaplayJuicePlugin({ juice: Juice, flow, width, height }) (or mountKaplayAdapter / createKaplayAdapterHandle).
2. Do NOT create a parallel shell (no juicekit-plus, no fake Pro component copies). Use Juice.init, JuiceUI.wire, createExperienceContract/createExperience, SmartPreloader, SettingsDrawer, PauseOverlay, VictoryModal, AchievementToast, and Juice.revive.show.
3. Route dt/input/coords/FX through k.juice (stepDt, input, toScreen, score, damage, hitstop, shake, burst) and attach k.opacity(1) to any sprite whose opacity changes.
4. Keep vertical swipe-feed compatibility intact (feed:engage, feed:disengage, feed:pause, feed:resume).
5. Use a non-overlapping 3-band flex layout (top bar + flex-1 stage + static bottom touch deck hidden on fine-pointer desktops >= 920px), >= 44px touch targets, try/catch around setPointerCapture, viewport-fit=cover, procedural Canvas sprites, and prefers-reduced-motion support.
6. Must pass `npx @alamiasoft/juicekit-cli audit --dir dist` at Grade S (>= 95/100).
```
