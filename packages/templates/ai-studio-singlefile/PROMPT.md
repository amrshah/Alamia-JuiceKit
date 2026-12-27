# Google AI Studio / Browser Sandbox Prompt — JuiceKit by AlamiaSoft

Paste this into Google AI Studio (Build Mode) or any single-file LLM sandbox:

> Build a playable single-file HTML5 Canvas game using **JuiceKit by AlamiaSoft**.
> - Include `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />`.
> - Load `<script src="https://juicekit.gamepad.win/kit/juicekit.min.js"></script>` (zero external fonts).
> - Mount all UI inside `<div id="juice-overlay">` (`pointer-events: none` root; `.jui-interactive` / `.jui-btn` on controls).
> - Initialize with `Juice.init({ theme: 'cyber', audioPack: 'arcade', enableWebMcp: true, enableGamepad: true })`.
> - Emit gameplay events with `Juice.hud.score.add()`, `Juice.hud.hp.set()`, `Juice.fx.flyCoins()`, `Juice.transition('iris', cb)`, and `Juice.revive.show({ onRevive, onGiveUp })`.
> - Keep all touch targets `>= 44x44px` with `touch-action: none` and fixed-timestep clamping (`dt <= 0.05s`).
