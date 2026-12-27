# @alamiasoft/juicekit-three

Thin, MIT-licensed Three.js adapter projecting 3D world coordinates into `#juice-overlay` screen space and bridging resize, pause, HUD, and audio to JuiceKit.

```ts
import { attachJuiceToThree } from '@alamiasoft/juicekit-three';

const bridge = attachJuiceToThree({ renderer, camera, juice: Juice });
bridge.score(200, enemy.position, { coins: 4 });
```
