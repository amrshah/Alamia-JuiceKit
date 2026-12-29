import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ComponentManifest, RegistryIndex, TemplateIndex } from '@alamiasoft/juicekit-schema';

export const LLMS_TXT_MAX_BYTES = 4096;

export interface GeneratedAiDocs {
  llmsTxtBytes: number;
  llmsFullBytes: number;
}

function truncateWords(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > 12 ? slice.slice(0, lastSpace) : slice;
  return cut.replace(/[,;:\-–—]+$/, '').trim();
}

function extractExportClass(manifest: ComponentManifest): string | null {
  for (const f of manifest.files) {
    if (f.type !== 'script') continue;
    const match = /^export class ([A-Za-z0-9_]+)/m.exec(f.content);
    if (match?.[1]) return match[1];
  }
  return null;
}

function extractComponentApi(manifest: ComponentManifest): {
  options: string[];
  methods: string[];
} {
  const options: string[] = [];
  const methods: string[] = [];
  const seenOpts = new Set<string>();
  const seenMethods = new Set<string>();
  const ignoredMethods = new Set([
    'constructor',
    'if',
    'for',
    'while',
    'switch',
    'catch',
    'return',
  ]);

  for (const f of manifest.files) {
    if (f.type !== 'script') continue;
    const optRe = /\bopts\??\.([A-Za-z_][A-Za-z0-9_]*)\b/g;
    let m: RegExpExecArray | null;
    while ((m = optRe.exec(f.content)) !== null) {
      const key = m[1];
      if (key && !seenOpts.has(key)) {
        seenOpts.add(key);
        options.push(key);
      }
    }
    const methodRe = /^\s{2}(?:async\s+)?([a-z][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/gm;
    while ((m = methodRe.exec(f.content)) !== null) {
      const name = m[1];
      const params = (m[2] ?? '').replace(/\s+/g, ' ').trim();
      if (name && !name.startsWith('_') && !ignoredMethods.has(name) && !seenMethods.has(name)) {
        seenMethods.add(name);
        methods.push(`${name}(${params})`);
      }
    }
  }
  return { options, methods };
}

export function generateAiDocs(
  index: RegistryIndex,
  manifests: ComponentManifest[],
  outDir: string,
  templateIndex?: TemplateIndex
): GeneratedAiDocs {
  const dir = resolve(outDir);
  mkdirSync(dir, { recursive: true });

  const freeCount = index.components.filter((c) => c.tier === 'free').length;
  const freeWidgetCount = index.components.filter(
    (c) => c.tier === 'free' && c.pack !== 'core'
  ).length;
  const proCount = index.components.length - freeCount;

  const catalogLines = index.components.map((c) => {
    const firstSentence = c.description.split(/[.;]/)[0]?.trim() ?? c.description;
    return `- ${c.name} (${c.pack}|${c.tier}): ${truncateWords(firstSentence, 22)}`;
  });

  const llmsTxt = [
    '# JuiceKit by AlamiaSoft',
    '> Zero-dep HTML5/Canvas/WebGL Game UI, Audio, Skins & QA.',
    'Full: https://juicekit.gamepad.win/llms-full.txt | MCP: /api/mcp',
    '',
    '## Quickstart (CDN)',
    '<link rel="stylesheet" href="https://juicekit.gamepad.win/kit/tokens.css" />',
    '<link rel="stylesheet" href="https://juicekit.gamepad.win/kit/juicekit-ui.css" />',
    '<script src="https://juicekit.gamepad.win/kit/juicekit.min.js"></script>',
    '<script src="https://juicekit.gamepad.win/kit/juicekit-ui.min.js"></script>',
    'Juice.init({theme?,audioPack?,fonts?,portal?,enableWebMcp?,enableGamepad?,autoFx?});',
    'JuiceUI.wire(Juice); // ScoreComboHud+HealthStaminaBar; autoFx',
    'Juice.theme.update({primary,secondary,accent,surface,material,radius,depth,font,caps})|setPreset(p)|getPalette()|onChange(cb)',
    'Juice.audio.play(hook,opts?)|resume()|toggleMute()|setPack(p)',
    'Juice.hud.score.add(pts,{x?,y?,crit?})|get()|reset(); Juice.hud.hp.set(cur,max?)|get()',
    'Juice.fx.flyCoins(x,y,n?)|flash(col?,ms?)|shake(n?)|transition(style,cb?)|revive.show({countdownSec?,onRevive,onGiveUp})',
    'Juice.share.captureCard(canvasOrMeta,meta?)|emit(ev,data)|on(ev,cb)|waitForFonts(ms?)|applySkinPack(skin)',
    'Events: score:add,score:reset,hp:change,combo:hit,fx:coins,fx:flash,fx:shake,transition:start,revive:show,theme:change,modal:open,modal:close,stage:clear,player:dead',
    '',
    '## Hooks (25), GEC & Skinning',
    'click,hover,error,locked,unlock,toast,typeBlip,hit,crit,combo,super,laser,emp,smash,dash,jump,doubleJump,coin,star,victory,defeat,cardFlip,cardPick,wheelTick,emote',
    'GEC v1.0: JuiceUI.createExperienceContract({gameId,title,profile})|createExperience(c) | arcade-meta,daily-puzzle,card-table,kids-safe,minimal-ad',
    '{unstyled:true,slots:{...}} -> 0 .jui-* | 16 OFL fonts | CLI: init|login|add|theme|font|skin|art|gec|diff|audit',
    '',
    '## Rules',
    '#juice-overlay (pointer-events:none; .jui-interactive), @layer juicekit, .jui-*, RTL, viewport-fit=cover, >=44px, touch-action:none, try/catch setPointerCapture.',
    'Audio: arcade|casual|scifi|tabletop. Themes: cyber,clay,scifi,tabletop,vapor,nordic,sunset,acid.',
    '',
    `## Registry (${index.components.length}: ${freeCount} free, ${proCount} pro)`,
    ...catalogLines,
    '',
  ].join('\n');

  const llmsTxtBytes = Buffer.byteLength(llmsTxt, 'utf8');
  if (llmsTxtBytes >= LLMS_TXT_MAX_BYTES) {
    throw new Error(
      `llms.txt exceeded ${LLMS_TXT_MAX_BYTES} B budget (${llmsTxtBytes} B). Shorten entries.`
    );
  }

  const fullSections = manifests.map((m) => {
    const cls = extractExportClass(m);
    const api = extractComponentApi(m);
    const usageLines: string[] = [];
    if (m.tier === 'free' && m.pack !== 'core' && cls) {
      usageLines.push(`- CDN Bundle: \`new JuiceUI.${cls}(opts).mount(container)\``);
      usageLines.push(
        `- CDN ESM: \`import { ${cls} } from 'https://juicekit.gamepad.win/kit/components/${m.pack}/${m.name}/${m.name}.js';\``
      );
      usageLines.push(`- CLI: \`npx juicekit add ${m.name}\``);
    } else if (m.tier === 'pro' && cls) {
      usageLines.push(
        `- Pro CLI/MCP (API key required): \`npx juicekit add ${m.name}\` -> \`new ${cls}(opts).mount(container)\``
      );
    } else if (cls) {
      usageLines.push(`- Core Primitive: bundled in \`juicekit.min.js\` (\`${cls}\`)`);
    }
    if (api.options.length) {
      usageLines.push(`- Options: ${api.options.map((o) => `\`${o}\``).join(', ')}`);
    }
    if (api.methods.length) {
      usageLines.push(`- Methods: ${api.methods.map((fn) => `\`${fn}\``).join(', ')}`);
    }

    return [
      `### ${m.name} (\`${m.pack}\` · \`${m.tier}\` · v${m.version})`,
      m.description,
      ...usageLines,
      `- Deps: ${m.registryDependencies.length ? m.registryDependencies.join(', ') : 'none'}`,
      `- Engines: ${m.engines.join(', ')}`,
      `- CSS tokens: ${m.cssTokens.length ? m.cssTokens.join(', ') : 'none'}`,
      `- Audio hooks: ${m.audioHooks.length ? m.audioHooks.join(', ') : 'none'}`,
      `- Files: ${m.files.map((f) => f.path).join(', ')}`,
      '',
    ].join('\n');
  });

  const templateSections =
    templateIndex && templateIndex.templates.length > 0
      ? [
          '',
          '## Template Library (Starters, Systems & Complete Games)',
          `Total Templates: ${templateIndex.templates.length} (${templateIndex.templates.filter((t) => t.tier === 'free').length} free, ${templateIndex.templates.filter((t) => t.tier === 'pro').length} pro)`,
          '- CLI: `npx @alamiasoft/juicekit-cli template list [--kind starter|system|game] [--tier free|pro]`',
          '- CLI Scaffold: `npx @alamiasoft/juicekit-cli template create <id> --name my-game --title "My Game" --theme cyber`',
          '- MCP: `list_templates`, `get_template` (bundles `templateDependencies` automatically)',
          '',
          ...templateIndex.templates.map((t) =>
            [
              `### ${t.id} (\`${t.kind}\` · \`${t.category}\` · \`${t.tier}\` · v${t.version})`,
              t.description,
              `- Engines: ${t.engines.join(', ')}`,
              `- UI Deps: ${t.registryDependencies.length ? t.registryDependencies.join(', ') : 'none'}`,
              `- System Deps: ${t.templateDependencies.length ? t.templateDependencies.join(', ') : 'none'}`,
              `- AI Guide: ${t.aiInstructions}`,
              '',
            ].join('\n')
          ),
        ]
      : [];

  const llmsFull = [
    '# JuiceKit JS by AlamiaSoft — Full Machine-Readable Catalog',
    `Version: ${index.version} | Components: ${index.components.length} (${freeCount} free, ${proCount} pro)`,
    'Canonical Portal: https://juicekit.gamepad.win | HTML Spec: https://juicekit.gamepad.win/docs/ai',
    'Remote MCP: https://juicekit.gamepad.win/api/mcp',
    'Core Stylesheet: https://juicekit.gamepad.win/kit/tokens.css',
    'Core Bundle (UMD global `Juice`, 15.00 KB gz): https://juicekit.gamepad.win/kit/juicekit.min.js',
    'Core Bundle (ESM, 12.96 KB gz): https://juicekit.gamepad.win/kit/juicekit.esm.min.js',
    `Free UI Bundle (${freeWidgetCount} Free widgets on \`window.JuiceUI\`): https://juicekit.gamepad.win/kit/juicekit-ui.min.js`,
    'Free UI Stylesheet: https://juicekit.gamepad.win/kit/juicekit-ui.css',
    '',
    '## Exact Declarative Runtime API (`window.Juice` & `window.JuiceUI`)',
    '```js',
    "Juice.init({ theme: 'cyber', audioPack: 'arcade', portal: 'auto', fonts: 'system', enableWebMcp: true, enableGamepad: true, autoFx: true });",
    'const ui = JuiceUI.wire(Juice); // mounts ScoreComboHud + HealthStaminaBar; options: { container?, hpLabel?, silentHp? }',
    "Juice.theme.setPreset('nordic'); // cyber|clay|scifi|tabletop|vapor|nordic|sunset|acid",
    "Juice.theme.update({ primary: '#2D6A4F', secondary: '#8B1E24', accent: '#D4AF37', surface: 'light', material: 'solid', radius: 12, depth: 4, font: 'fantasy-rpg', caps: false });",
    'Juice.theme.getPalette(); // { primary, secondary, accent, bg, panel, text, contrastRatio, wcagPass }',
    'Juice.theme.onChange((palette) => { /* repaint canvas */ });',
    "Juice.audio.setPack('casual'); // arcade|casual|scifi|tabletop",
    "Juice.audio.play('coin', { step: 1 }); // 25 hooks: click,hover,error,locked,unlock,toast,typeBlip,hit,crit,combo,super,laser,emp,smash,dash,jump,doubleJump,coin,star,victory,defeat,cardFlip,cardPick,wheelTick,emote",
    'Juice.audio.resume(); // explicit iOS/WebView AudioContext recovery',
    'Juice.audio.toggleMute(); // returns boolean muted',
    'Juice.hud.score.add(250, { x: 240, y: 180, crit: true }); // returns total score + emits score:add + floating popup',
    'Juice.hud.score.get(); Juice.hud.score.reset();',
    'Juice.hud.hp.set(60, 100); Juice.hud.hp.get();',
    'Juice.fx.flyCoins(240, 180, 5); // Bezier coins to HUD + coin SFX',
    "Juice.fx.flash('#ffffff', 160); // screen flash overlay",
    'Juice.fx.shake(1); // damped canvas shake',
    "Juice.transition('iris', () => loadStage(2)); // animated wipe; midpoint callback guaranteed",
    'Juice.revive.show({ countdownSec: 5, onRevive, onGiveUp }); // renders built-in Continue? modal',
    "Juice.emit('hp:change', { current: 40, max: 100, delta: -20 });",
    "Juice.on('score:add', ({ points, total, x, y, crit }) => {});",
    "Juice.share.captureCard({ title: 'Aegis Drift', score: 12500, stars: 3 }); // or captureCard(canvas, meta)",
    'Juice.waitForFonts(2000);',
    'Juice.applySkinPack(skinPack);',
    '```',
    '',
    '## Published npm Packages & Thin Engine Adapters (MIT)',
    '```bash',
    'npm install @alamiasoft/juicekit',
    'npm install @alamiasoft/juicekit-kaplay   # or -phaser / -three',
    'npm install -D @alamiasoft/juicekit-qa',
    'npx @alamiasoft/juicekit-cli create --starter platformer-kaplay --name my-game',
    'npx @alamiasoft/juicekit-cli init | list | add <component> | gec init | export --target pwa | verify --dir dist | audit <file-or-dir>',
    '```',
    '```js',
    "import '@alamiasoft/juicekit/tokens.css';",
    "import { Juice, createJuiceKit, ThemeEngine, AudioEngine, JuiceBus, SafeStore, FONT_PACKS } from '@alamiasoft/juicekit';",
    "import { ExperienceFlow, ProgressStore, ProceduralMusicLoop, createExperience } from '@alamiasoft/juicekit/gec';",
    "import { createExperienceContract } from '@alamiasoft/juicekit-schema';",
    "import { auditGame, certifyGamePackage, runExperienceJourney, BotPlaytestRunner } from '@alamiasoft/juicekit-qa';",
    "const report = auditGame(htmlOrSourceString); // returns { passed, score, craftScore, grade ('S'|'A'|'B'|'C'|'D'), categories, checks, issues }",
    "new JuiceUI.SettingsDrawer({ audio: Juice.audio, music, controlMode: 'gestures', onChange }).open({ onClose? }); // auto-mounts into #juice-overlay (inline .mount(container) also works)",
    "new JuiceUI.VictoryModal({ audio: Juice.audio }).open({ stars: 3, score: 1200, title: 'STAGE CLEAR!', onNext, onReplay, onHome });",
    "new JuiceUI.TouchGesturePad({ mode: 'platformer', onMove, onJumpStart, onJumpEnd, onSwipe }).mount(stageEl); // modes: 'platformer' | 'one-finger' | 'swipe-4way'",
    '```',
    '',
    '## Canonical `JuiceEvents` Event Bus Contract',
    '- `score:add`: `{ points, total, x?, y?, crit? }` | `score:reset`: `{ total }`',
    '- `hp:change`: `{ current, max, delta? }`',
    '- `combo:hit`: `{ step, x?, y? }`',
    '- `fx:coins`: `{ x, y, count }`',
    '- `fx:flash`: `{ color?, durationMs? }`',
    '- `fx:shake`: `{ intensity }`',
    '- `transition:start`: `{ style }`',
    '- `revive:show`: `{ countdownSec, onRevive?, onGiveUp? }`',
    '- `theme:change`: `ThemePalette`',
    '- `audio:change`: `AudioConfig`',
    '- `modal:open`: `{ id }` | `modal:close`: `{ id }`',
    '- `stage:clear`: `{ stage, stars, score }` | `player:dead`: `{ score, canRevive? }`',
    '- `gamepad:connect` / `gamepad:disconnect` / `gamepad:action`',
    '',
    '## Game Experience Contract (GEC v1.0)',
    'Every game should declare a GEC v1.0 profile (`arcade-meta`, `daily-puzzle`, `card-table`, `kids-safe`, `minimal-ad`) covering the 9-stage player journey (`launch -> home -> daily-reward -> level-select -> pre-game -> playing <-> paused -> result -> post-game` + reopen/continue persistence).',
    '```js',
    "const gec = JuiceUI.createExperienceContract({ gameId: 'my-game', title: 'My Game', profile: 'arcade-meta', totalLevels: 10 });",
    "const { flow, store, music } = JuiceUI.createExperience(gec, { bus: Juice.bus, audio: Juice.audio, music: { style: 'cozy' } });",
    "music.setStyle('arcade'); // cozy | arcade | adventure | zen (auto-pauses on document.hidden)",
    'music.setVolume(0.8); music.resume(); // native Music volume (0..1) + iOS resume',
    'store.setSettings({ musicVolume: 1, sfxVolume: 0.35, muted: false, musicMuted: false, reducedMotion: false });',
    'new JuiceUI.SettingsDrawer({ audio: Juice.audio, music, musicVolume: 1, sfxVolume: 0.35, onChange: (p) => store.setSettings(p) });',
    "new JuiceUI.SmartPreloader({ audio: Juice.audio }).showSplash({ title: 'My Game', subtitle: 'Tap to skip', emblem: '<svg viewBox=\"0 0 64 64\"></svg>', durationMs: 900, onDone: () => flow.finishLaunch() });",
    'flow.finishLaunch(); // -> home; store.getHomeCtaLabel() returns "Play" or "Continue Level N"',
    'flow.claimDailyReward(50); // UTC duplicate-claim guarded (disabled on kids-safe & minimal-ad)',
    'store.getState(); // { currentLevel, highestUnlockedLevel, levels: { [id]: { bestScore, stars, completed } }, totalCoins, achievements, seenTutorials, lastRewardClaimDate, streakDay, settings: { muted, musicMuted, reducedMotion, musicVolume, sfxVolume } }',
    'flow.getSnapshot(); // { stage, levelId, outcome, lastScore, lastStars, homeCtaLabel, canClaimDailyReward }',
    'flow.createWebMcpAdapter(base); // wraps GEC actions onto window.__JUICEKIT_WEBMCP__',
    'new JuiceUI.PauseOverlay({ audio: Juice.audio }).open({ onResume, onRestart, onSettings?, onHome? }); // compact GEC pause modal',
    '// Note: JuiceUI.wire() applies compact @media (max-width: 520px) rules automatically on portrait screens.',
    '```',
    '- `ProgressStore` methods: `load()`, `save()`, `reset()`, `getState()`, `isReturningPlayer()`, `getHomeCtaLabel()`, `hasSeenTutorial(id)`, `markTutorialSeen(id)`, `canClaimDailyReward(now?)`, `claimDailyReward(coins?, now?)`, `recordLevelResult(levelId, { won, score, stars?, coinsEarned?, totalLevels? })`, `setSettings(patch)`',
    '- `ExperienceFlow` methods: `getSnapshot()`, `finishLaunch()`, `goHome()`, `openDailyReward()`, `claimDailyReward(coins?)`, `openLevelSelect()`, `selectLevel(levelId)`, `startLevel(levelId?)`, `pause()`, `resume()`, `completeLevel({ won, score, stars?, coinsEarned? })`, `advancePostGame()`, `simulateReopen()`, `createWebMcpAdapter(base?)` (use `getState`, NOT `getGameState`)',
    '- CLI: `npx juicekit gec init --profile arcade-meta` | `npx juicekit gec verify experience-contract.json`',
    '- MCP: `generate_experience_contract`, `verify_experience_journey` (8 total MCP tools)',
    '',
    '## Headless Skinning & Typography',
    '- Components accept `{ unstyled: true, slots: { ... }, classNames: { ... } }` and emit `data-slot` attributes with zero `.jui-*` styling classes.',
    '- Use `.jui-frame-9slice` (`--j-9s-src`, `--j-9s-slice`, `--j-9s-width`, `--j-9s-repeat`) for bespoke 9-slice art.',
    '- 16 curated OFL font packs via `npx juicekit font add <id> --self-host` (incl. `arabic-rtl`, `urdu-rtl`).',
    '',
    '## Non-Negotiable UI Contrast, Scroll & Audio Rules',
    '- **Tailwind CSS v4 `@layer` Cascade Order:** When using Tailwind CSS v4 alongside JuiceKit, declare `@layer theme, base, components, utilities, juicekit;` BEFORE `@import "tailwindcss";` so `@layer juicekit` styles win over Tailwind preflight/base resets and utility defaults without `!important`.',
    '- **Explicit Surface Ink (Zero Theme Bleed):** Any modal, card, toast, or well with a hardcoded light background (`#fffdf9`, `#f5ebd9`, etc.) MUST explicitly declare dark `color` (`#2b1a0e` / WCAG AA+ >= 4.5:1) so dark presets cannot bleed white `--j-text` onto light panels. Disabled buttons must use high-contrast surface/ink pairs instead of low opacity (`< 0.6`).',
    '- **Modal Scrollability Under `touch-action: none`:** Scrollable modal sheets (`overflow-y: auto; max-height: 82dvh`) MUST set `touch-action: pan-y; overscroll-behavior: contain; -webkit-overflow-scrolling: touch;`, and interactive buttons/sliders inside must set `touch-action: pan-y manipulation;`.',
    '- **Wrapping Buttons & Concise Copy:** Never lock modal buttons to `white-space: nowrap`; allow `white-space: normal; text-align: center; overflow-wrap: break-word;` and keep portrait modal labels short.',
    '- **Soft Throttled SFX + Separate Volume Sliders:** Keep music louder than SFX by default (e.g. music `100%`, SFX `35%`). `AudioEngine` includes built-in 60ms per-hook throttling (`setThrottle(ms)` / `{ throttle: false }`). Use `SettingsDrawer({ audio: Juice.audio, music })` — never monkey-patch `music.ctx` or inject sliders manually.',
    '- **Automatic `#juice-overlay` Modal Mounting:** `PauseOverlay`, `VictoryModal`, `OrientationLock`, `ReviveAdGate`, `SceneTransitions`, `ScreenFxLayer`, and `SpotlightTutorial` mount directly into `#juice-overlay` (fallback `document.body`) and return the mounted overlay element — never adopt nodes off `document.body.lastElementChild`.',
    '- **Canvas Craft & Game-Feel Contract (Grade S Target):** Never stop at flat single-`fill()` geometric shapes. Scale 2D canvases by `devicePixelRatio`, clamp `dt` with `Math.min(...)`, use layered gradients/bevels/highlights/shadows or sprites with a framed playfield, add shatter/burst/ring particles and easing animations on clears/hits, use `Juice.transition(...)` between screens, wrap `localStorage` and `setPointerCapture` in `try/catch`, and never multiply gain values by `>= 2`.',
    '- **Visual Identity & Bespoke Theme:** Customize `Juice.theme.update(...)` or `Juice.applySkinPack(...)` to match the game genre/mood instead of defaulting every game to dark `cyber`. Use `SmartPreloader.showSplash(...)` with an inline SVG emblem/mascot or animated Canvas backdrop on Splash & Title screens (or import user-created art via `npx juicekit skin import` / `.jui-frame-9slice`).',
    '',
    '## Components',
    '',
    ...fullSections,
    ...templateSections,
  ].join('\n');

  const skillMd = [
    '---',
    'name: juicekit-game-ui',
    'description: Build polished HTML5, Canvas, and WebGL game HUDs, procedural Web Audio, touch controls, meta loops, and portal shells with JuiceKit JS by AlamiaSoft.',
    '---',
    '',
    '# JuiceKit JS Agent Skill',
    '',
    '## Canonical Live URLs',
    '- Core Stylesheet: `https://juicekit.gamepad.win/kit/tokens.css`',
    '- Core Runtime (UMD `window.Juice`, 15.00 KB gz): `https://juicekit.gamepad.win/kit/juicekit.min.js`',
    '- Core Runtime (ESM, 12.96 KB gz): `https://juicekit.gamepad.win/kit/juicekit.esm.min.js`',
    `- Free UI Bundle (${freeWidgetCount} Free widgets on \`window.JuiceUI\`): \`https://juicekit.gamepad.win/kit/juicekit-ui.min.js\``,
    '- Free UI Stylesheet: `https://juicekit.gamepad.win/kit/juicekit-ui.css`',
    '- Full API & Component Docs: `https://juicekit.gamepad.win/llms-full.txt` (HTML mirror: `https://juicekit.gamepad.win/docs/ai`)',
    '- Remote HTTP MCP: `https://juicekit.gamepad.win/api/mcp`',
    '- Public Free Registry: `https://juicekit.gamepad.win/api/registry/free/<name>.json`',
    '- Pro Registry (API key required): `https://juicekit.gamepad.win/api/registry/pro/<name>.json`',
    '',
    '## Exact Runtime Signatures',
    '- `Juice.init({ theme?, audioPack?, fonts?, fontMode?, portal?, enableWebMcp?, enableGamepad?, autoFx? })`',
    '- `JuiceUI.wire(Juice, { container?, hpLabel?, silentHp? })` (mounts `ScoreComboHud` + `HealthStaminaBar` inside `#juice-overlay`; pass `{ hpLabel: "Moves", silentHp: true }` for puzzle move counters)',
    '- `new JuiceUI.SettingsDrawer({ audio: Juice.audio, music, musicVolume?, sfxVolume?, controlMode?, onChange? }).open({ onClose? })` (built-in Music 100% + SFX 35% sliders, optional Controls selector, Haptics & Reduced Motion toggles; auto-mounts into `#juice-overlay`, `.mount(container)` also supported inline)',
    '- `music.setVolume(0..1)` / `music.getVolume()` / `music.setStyle("cozy" | "arcade" | "adventure" | "zen")` / `music.resume()` (auto-suspends/resumes on `document.hidden` / `visibilitychange`; no `music.ctx` monkey-patching needed)',
    '- `store.setSettings({ musicVolume, sfxVolume, muted, musicMuted, reducedMotion })` (use exact keys `musicVolume` & `sfxVolume`, NOT `music`/`sfx`)',
    '- `new JuiceUI.SmartPreloader({ audio: Juice.audio }).showSplash({ title, subtitle?, emblem?, tip?, durationMs?, onDone? })` (animated splash screen mounted in `#juice-overlay`, tap-to-skip, reduced-motion aware)',
    '- `Juice.audio.play(hook, { step?, index?, volume?, throttle? })` (built-in 60ms per-hook throttle via `Juice.audio.setThrottle(ms)`)',
    '- `Juice.theme.update({ primary?, secondary?, accent?, surface?, material?, radius?, depth?, font?, caps? })` / `setPreset(name)` / `getPalette()` / `onChange(cb)`',
    '- `Juice.audio.play(hook, opts?)` / `resume()` / `toggleMute()` / `setPack(pack)`',
    '- `Juice.hud.score.add(points, { x?, y?, crit? })` / `get()` / `reset()`',
    '- `Juice.hud.hp.set(current, max?)` / `get()`',
    '- `Juice.fx.flyCoins(x, y, count?)` / `flash(color?, durationMs?)` / `shake(intensity?)`',
    '- `Juice.transition(style, onMidpoint?)` / `Juice.revive.show({ countdownSec?, onRevive?, onGiveUp? })`',
    '- `Juice.share.captureCard(canvasOrMeta, meta?)` / `Juice.waitForFonts(timeoutMs?)` / `Juice.applySkinPack(skinPack)`',
    '- `Juice.emit(event, payload)` / `Juice.on(event, handler)`',
    '',
    '## Published npm Packages & Thin Engine Adapters (MIT)',
    '- Core & QA: `npm install @alamiasoft/juicekit` + `npm install -D @alamiasoft/juicekit-qa`',
    '- Thin Engine Adapters (zero core lock-in): `@alamiasoft/juicekit-kaplay` (`createKaplayJuicePlugin`), `@alamiasoft/juicekit-phaser` (`attachJuiceToPhaserScene`), `@alamiasoft/juicekit-three` (`attachJuiceToThree`)',
    '- Editable CLI Starters: `npx @alamiasoft/juicekit-cli create --starter arcade-canvas|platformer-kaplay|phaser-scene|three-arena`',
    '- Template Library: `npx @alamiasoft/juicekit-cli template list [--kind starter|system|game]` | `npx @alamiasoft/juicekit-cli template create <id> --name my-game` | MCP: `list_templates`, `get_template`',
    '- Export & Verify: `npx @alamiasoft/juicekit-cli export --target pwa|poki|crazygames|android-twa|gamepad-win` | `verify --dir dist` | `audit <file-or-dir>`',
    "- `import { Juice, createJuiceKit, ThemeEngine, AudioEngine, JuiceBus, SafeStore, FONT_PACKS } from '@alamiasoft/juicekit';`",
    "- `import { ExperienceFlow, ProgressStore, ProceduralMusicLoop, createExperience } from '@alamiasoft/juicekit/gec';`",
    "- `import '@alamiasoft/juicekit/tokens.css';`",
    "- `import { auditGame, certifyGamePackage, runExperienceJourney, BotPlaytestRunner } from '@alamiasoft/juicekit-qa';`",
    '- `auditGame(htmlOrSourceString)` -> `{ passed, score, craftScore, grade, categories, checks, issues }`',
    "- `TouchGesturePad({ mode: 'platformer' | 'one-finger' | 'swipe-4way', onMove, onJumpStart, onJumpEnd, onSwipe })` + `SettingsDrawer({ controlMode })` + `VictoryModal.open({ stars, score, title?, onNext?, onReplay, onHome? })`",
    '- CLI: `npx @alamiasoft/juicekit-cli create | init | list | add <component> | gec init | export | verify | audit <file-or-dir>`',
    '',
    '## Canonical Event Names (`Juice.on`)',
    '`score:add`, `hp:change`, `combo:hit`, `fx:coins`, `fx:flash`, `fx:shake`, `transition:start`, `revive:show`, `theme:change`, `modal:open`, `modal:close`, `stage:clear`, `player:dead`',
    '',
    '## Mandatory Rules When Generating Games',
    '1. Always include `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />`.',
    '2. Prefer loading `juicekit-ui.min.js` (`window.JuiceUI`) or `npx juicekit add <name>` instead of hand-coding duplicate HUDs, modals, or coin animations (`Juice.init` has `autoFx: true` by default).',
    '3. Mount all UI inside `#juice-overlay` (`pointer-events: none` on root, `pointer-events: auto` / `.jui-interactive` on buttons/modals).',
    '4. Keep all styles wrapped in `@layer juicekit { ... }` with `.jui-*` class prefix and logical RTL CSS (`inset-inline-*`, `margin-inline`, `padding-block`). When using Tailwind CSS v4, declare `@layer theme, base, components, utilities, juicekit;` BEFORE `@import "tailwindcss";` so `@layer juicekit` wins over Tailwind preflight/base resets without `!important`.',
    '5. Touch controls MUST set `touch-action: none`, `user-select: none`, `>= 44x44px` targets, wrap `setPointerCapture(e.pointerId)` in `try/catch`, and support touch fallback so Chrome DevTools mobile emulation never freezes.',
    '6. Default to offline-safe system font stacks (`fonts: "system"`). Never require Google Fonts CDN for playable ads.',
    '7. Unlock procedural Web Audio on activating user gestures and call `Juice.audio.resume()` on `visibilitychange` recovery on iOS Safari / WebViews.',
    '8. Respect `prefers-reduced-motion: reduce` and `--j-juice: 0`.',
    '9. Declare a **GEC v1.0** contract (`arcade-meta` | `daily-puzzle` | `card-table` | `kids-safe` | `minimal-ad`) via `JuiceUI.createExperienceContract` / `npx juicekit gec init` and verify the full player journey (splash -> home Continue/Play -> UTC-guarded daily reward -> level select -> pause/resume -> win/unlock -> reopen persistence; disable daily rewards on `kids-safe`).',
    '10. Expose opt-in `window.__JUICEKIT_WEBMCP__` hooks for QA/testing bots instead of brittle DOM scraping.',
    '11. **Contrast & No Theme Bleed:** Any modal, card, toast, or stat well with a hardcoded light background MUST explicitly declare dark `color` (WCAG AA+ >= 4.5:1) so dark presets never bleed white `--j-text` onto cream panels. Avoid low-opacity (`< 0.6`) disabled buttons — use solid high-contrast surface/ink colors.',
    '12. **Scrollable Modals & Wrapping Buttons:** Under a `touch-action: none` game shell, scrollable modal sheets (`overflow-y: auto`) MUST declare `touch-action: pan-y; overscroll-behavior: contain;` (and `touch-action: pan-y manipulation;` on controls inside). Never put `white-space: nowrap` on modal/CTA buttons — use `white-space: normal; overflow-wrap: break-word;` and concise copy.',
    '13. **Soft Throttled SFX & Separate Volume Controls:** `AudioEngine` throttles rapid hooks (60ms default). Never layer harsh duplicate SFX bursts or multiply gain by `>= 2`. Use `SettingsDrawer({ audio: Juice.audio, music })` for built-in Music (100%) and SFX (35%) sliders; never monkey-patch `music.ctx` or `.healthBar.audio`.',
    '14. **Canvas Craft & Game-Feel (Grade S Bar):** Scale 2D canvases by `devicePixelRatio` and clamp `dt` via `Math.min()`. Avoid flat single-`fill()` placeholder shapes: render layered gradients/bevels/highlights/shadows or sprites in a framed playfield, emit shatter/spark/ring particles with easing on actions, and use `Juice.transition(...)` between scenes. All JuiceKit modals mount into `#juice-overlay` automatically.',
    '15. **Visual Identity & Splash Hero:** Pick a genre-appropriate palette/material via `Juice.theme.update(...)` or `Juice.applySkinPack(...)` instead of defaulting to dark `cyber`. Launch with `new JuiceUI.SmartPreloader({ audio: Juice.audio }).showSplash({ title, subtitle, emblem: "<svg ...>", durationMs: 900, onDone })` and show a live animated Canvas or bespoke SVG hero behind the Title menu.',
    '',
    '## `audit_game` Pre-Flight Checklist (25 Checks + Craft Grade S–D)',
    '- [ ] `viewport-fit=cover` present',
    '- [ ] Touch targets `>= 44px`, `touch-action: none`, and `try/catch` around `setPointerCapture`',
    '- [ ] Overlay uses `pointer-events: none` pass-through',
    '- [ ] AudioContext unlocked on user gesture with `visibilitychange` resume & gain `<= 1.0`',
    '- [ ] Safe-area insets applied via `--j-safe-*`',
    '- [ ] No global CSS resets leaking outside `#juice-overlay`',
    '- [ ] No SDK monkey-patching (`music.ctx`, `.healthBar.audio`, `document.body.lastElementChild`)',
    '- [ ] `localStorage` wrapped in `try/catch` or `SafeStore`',
    '- [ ] `requestAnimationFrame` clamps `dt` (`Math.min`) & canvas uses `devicePixelRatio`',
    '- [ ] `prefers-reduced-motion` / `--j-juice` respected',
    '- [ ] Scrollable modals set `touch-action: pan-y` (`modal-scroll-safe`)',
    '- [ ] Hardcoded light modal/card/toast surfaces declare explicit dark `color` (`explicit-surface-ink`)',
    '- [ ] Modal/CTA buttons allow text wrapping without `white-space: nowrap` (`button-wrap-safe`)',
    '- [ ] Layered Canvas shading/gradients + action particles + `Juice.transition(...)` + Music/SFX sliders (`craftScore` Grade S)',
    '',
  ].join('\n');

  const agentsMd = [
    '# JuiceKit JS AGENTS.md',
    '',
    'Read `llms.txt` first (< 4 KB) for the complete JuiceKit JS component index and declarative API.',
    'Load `juicekit.min.js` + `juicekit-ui.min.js` (single-file free UI bundle) or use `npx juicekit add <component>`.',
    'Follow all rules in `SKILL.md` (`@layer juicekit`, `.jui-*`, `viewport-fit=cover`, `>= 44px` touch targets, `try/catch setPointerCapture`, `pointer-events: none` overlay pass-through, RTL logical CSS, and Web Audio unlock).',
    '',
  ].join('\n');

  writeFileSync(join(dir, 'llms.txt'), llmsTxt, 'utf8');
  writeFileSync(join(dir, 'llms-full.txt'), llmsFull, 'utf8');
  writeFileSync(join(dir, 'SKILL.md'), skillMd, 'utf8');
  writeFileSync(join(dir, 'AGENTS.md'), agentsMd, 'utf8');

  return { llmsTxtBytes, llmsFullBytes: Buffer.byteLength(llmsFull, 'utf8') };
}
