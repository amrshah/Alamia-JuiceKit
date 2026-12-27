# `@alamiasoft/juicekit-shell-core`

Zero-dependency, MIT-licensed runtime shell primitives for HTML5, Canvas, and WebGL games.

## Included Primitives
- **`StageController` & `ObjectPool`** — DPR scaling (`maxDpr <= 2`), clamped frame `dt`, hit-stop freeze frames, pause/resume, and object pooling.
- **`HapticsManager`** — Safe `navigator.vibrate` patterns (`tap`, `impact`, `heavy`, `success`, `error`, `combo`) respecting `prefers-reduced-motion: reduce`.
- **`BackStackManager`** — LIFO modal/drawer navigation stack with `Escape` key binding.
- **`I18nManager`** — Lightweight dictionary lookup with `{{var}}` interpolation and automatic RTL (`dir="rtl"`) handling for `ar`, `ur`, `he`, `fa`.
- **`mountShell()`** — Orchestrates all four primitives plus `visibilitychange` auto-pause and audio resume hooks.

## Commercial Extensions
Pro `mountProShell` (Pro widget slots, `feedMode` / `setFeedEngaged` vertical-feed contract, `ComplianceMonetizationBridge`, `ActionButtonCluster`, and multi-portal export wrappers) lives in the commercial `@alamiasoft/juicekit-shell` package.
