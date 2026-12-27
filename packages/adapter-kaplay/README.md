# @alamiasoft/juicekit-kaplay

Thin, MIT-licensed KAPLAY.js v3001 plugin bridging KAPLAY games to JuiceKit (`window.Juice` or `@alamiasoft/juicekit`). Zero hard runtime dependencies.

```ts
import kaplay from 'kaplay';
import { createKaplayJuicePlugin } from '@alamiasoft/juicekit-kaplay';

const k = kaplay({
  width: 480,
  height: 720,
  letterbox: true,
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: 480, height: 720 })],
});

// Inside your scene:
k.juice.score(150, enemy.pos, { coins: 3, crit: true });
k.juice.burst(enemy.pos, { color: [186, 230, 253], count: 12 });
k.juice.damage(20, { shake: 8, hitstopMs: 55 });
const dt = k.juice.stepDt(); // 0 while paused or in hitstop, clamped <= 0.05s
```

### Responsive Stage Modes (`computeResponsiveStage`)
- **`letterbox`** (default for fixed-fairness arcade/platformer stages like *Frost Bros*): exact `baseWidth × baseHeight` logical stage flanked by desktop side rails.
- **`expand-safe`**: preserves the safe center while expanding overscan world width/height up to `maxExpandAspect` (2.1×).
- **`adaptive-grid`**: fills the entire viewport (`1:1` pixels) for puzzle boards, card tables, and strategy grids.

### One-Way Pass-Through Platforms (`attachOneWayPlatformPhysics`)
```ts
import { attachOneWayPlatformPhysics } from '@alamiasoft/juicekit-kaplay';
attachOneWayPlatformPhysics(hero, 'platform');
```
