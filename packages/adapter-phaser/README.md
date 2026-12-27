# @alamiasoft/juicekit-phaser

Thin, MIT-licensed Phaser 3 adapter bridging Phaser camera coordinates, pause/resume, and shake to JuiceKit.

```ts
import { attachJuiceToPhaserScene } from '@alamiasoft/juicekit-phaser';

const bridge = attachJuiceToPhaserScene(this, { juice: Juice });
bridge.score(100, enemy.x, enemy.y, { coins: 3 });
bridge.damage(15);
```
