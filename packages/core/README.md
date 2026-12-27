# `@alamiasoft/juicekit`

Zero-dependency core runtime engine for **JuiceKit by AlamiaSoft** (`14.99 KB` gzipped UMD, `12.96 KB` gzipped ESM). Works over raw `<canvas>`, Phaser 3, PixiJS, Three.js, Babylon.js, PlayCanvas, or KAPLAY.

- **License:** MIT
- **Docs & Live CDN:** https://juicekit.gamepad.win
- **AI Docs:** [`llms.txt`](https://juicekit.gamepad.win/llms.txt) · [`llms-full.txt`](https://juicekit.gamepad.win/llms-full.txt) · [`SKILL.md`](https://juicekit.gamepad.win/SKILL.md)
- **Repository:** https://github.com/amrshah/Alamia-JuiceKit

## Install

```bash
npm install @alamiasoft/juicekit
```

## Key Exports

- `import { createJuice, ThemeEngine, AudioEngine, JuiceBus, SafeStore, FONT_PACKS } from '@alamiasoft/juicekit';`
- `import { ExperienceFlow, ProgressStore, ProceduralMusicLoop, createExperience } from '@alamiasoft/juicekit/gec';`
- `import '@alamiasoft/juicekit/tokens.css';`
- Single-file CDN bundle: `https://juicekit.gamepad.win/kit/juicekit.min.js`

## Features

- Engine-agnostic `#juice-overlay` (`pointer-events: none` pass-through) & `.jui-*` CSS layer (`@layer juicekit`)
- 8 theme presets, WCAG AA contrast validation, Canvas palette sync, 16 offline OFL font packs
- Procedural Web Audio synth (4 personalities, 25 SFX hooks, 60ms throttle, iOS `visibilitychange` recovery)
- GEC v1.0 9-stage player journey, UTC-guarded daily rewards, and `ProceduralMusicLoop` (`cozy`, `arcade`, `adventure`, `zen`)
- Hardware Gamepad API navigator, Canvas Share-Card composite helper, and opt-in `window.__JUICEKIT_WEBMCP__` bridge
