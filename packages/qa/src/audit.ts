export interface AuditIssue {
  id: string;
  severity: 'error' | 'warn' | 'info';
  message: string;
}

export interface AuditCategories {
  shell: number;
  input: number;
  audio: number;
  ui: number;
  canvasCraft: number;
  experience: number;
}

export interface AuditReport {
  passed: boolean;
  score: number;
  craftScore: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  categories: AuditCategories;
  checks: Record<string, boolean>;
  issues: AuditIssue[];
}

function pctOf(flags: boolean[]): number {
  if (flags.length === 0) return 100;
  return Math.round((flags.filter(Boolean).length / flags.length) * 100);
}

function gradeFromScore(score: number): AuditReport['grade'] {
  if (score >= 95) return 'S';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  return 'D';
}

export function auditGame(source: string): AuditReport {
  const issues: AuditIssue[] = [];
  const hasViewportFit = /viewport-fit\s*=\s*cover/i.test(source);
  const hasTouchAction =
    /touch-action\s*:\s*none|\bjui-touch\b|juicekit\.min\.js|tokens\.css/i.test(source);
  const hasOverlay = /id\s*[:=]\s*["']juice-overlay["']|#juice-overlay\b|Juice\.init\(/i.test(
    source
  );
  const hasPointerPass =
    /pointer-events\s*:\s*none|id\s*[:=]\s*["']juice-overlay["']|#juice-overlay\b|juicekit\.min\.js|tokens\.css/i.test(
      source
    );
  const hasAudioUnlock =
    /AudioEngine|AudioContext|webkitAudioContext|Juice\.init\(|audioPack/i.test(source);
  const hasSafeArea = /safe-area-inset|--j-safe-|tokens\.css|juicekit\.min\.js/i.test(source);
  const hasWebMcp = /__JUICEKIT_WEBMCP__|enableWebMcp\s*:\s*true/i.test(source);
  const hasGecContract = /experience-contract|createExperience|ExperienceFlow|gecVersion/i.test(
    source
  );
  const declaresArcadeMeta = hasGecContract && /profile\s*:\s*['"]arcade-meta['"]/.test(source);
  const mountsExecutableShell = /mountProExperienceShell|mountArcadeShell|data-gec-screen/.test(
    source
  );
  const gecExecutableShell = !declaresArcadeMeta || mountsExecutableShell;
  const hasGoogleFonts = /fonts\.googleapis\.com/i.test(source);

  // Flag explicit small interactive button/control heights (20px..43px); ignore thin progress bars (<=18px), decorative elements, and checkbox/radio boxes
  const interactiveCss = source.replace(/([^{}\n;]+)\{([^}]*)\}/g, (full, sel: string) =>
    /(?:badge|chip|dot|coin|icon|crest|pip|swatch|star|avatar|slot|ring|wrap|track|fill|bar|gauge|checkbox|radio)/i.test(
      sel
    ) && !/(?:button|\bbtn\b)/i.test(sel)
      ? ''
      : full
  );
  const smallTarget = /(?:min-height|height)\s*:\s*(2\d|3\d|4[0-3])px/i.exec(interactiveCss);
  const hitTargetOk = !smallTarget;

  // Ensure referenced Juice / JuiceUI globals are actually loaded via CDN, local script, ESM import, require, or module bundler
  const isHtmlDoc = /<html|<head|<body|<!doctype/i.test(source);
  const usesJuice = /\bJuice\.(?:init|audio|hud|fx|theme|transition|revive|on|emit)\b/.test(source);
  const usesJuiceUi = /\bJuiceUI\.\w+/.test(source);
  const hasBundlerModule =
    /<script\b[^>]*\btype\s*=\s*['"]module['"][^>]*\bsrc\s*=\s*['"][^'"]+['"]/i.test(source);
  const hasCoreLoad =
    hasBundlerModule ||
    /<script\b[^>]*\bsrc\s*=\s*['"][^'"]*juicekit(?:\.esm)?(?:\.min)?\.js[^'"]*['"]/i.test(
      source
    ) ||
    /\bimport\b[\s\S]{0,160}['"][^'"]*(?:@alamiasoft\/juicekit|juicekit(?:\.esm)?(?:\.min)?\.js)[^'"]*['"]/.test(
      source
    ) ||
    /\brequire\(\s*['"][^'"]*juicekit[^'"]*['"]\s*\)/.test(source);
  const hasUiLoad =
    hasBundlerModule ||
    /<script\b[^>]*\bsrc\s*=\s*['"][^'"]*juicekit-ui(?:\.esm)?(?:\.min)?\.js[^'"]*['"]/i.test(
      source
    ) ||
    /\bimport\b[\s\S]{0,160}['"][^'"]*(?:juicekit-ui|@alamiasoft\/juicekit\/gec|\/components\/)[^'"]*['"]/.test(
      source
    ) ||
    /\brequire\(\s*['"][^'"]*juicekit-ui[^'"]*['"]\s*\)/.test(source);
  const missingCore = isHtmlDoc && usesJuice && !hasCoreLoad;
  const missingUi = isHtmlDoc && usesJuiceUi && !hasUiLoad;
  const sdkScriptsLoaded = !missingCore && !missingUi;

  // Non-breaking polish guardrails (warn)
  const hasScrollableModal = /overflow-y\s*:\s*(?:auto|scroll)/i.test(source);
  const modalScrollSafe = !hasScrollableModal || /touch-action\s*:\s*pan-y/i.test(source);

  const hasMissingSurfaceInk =
    /[.#][\w-]*(?:modal|sheet|card|toast|dialog|well)[\w-]*\s*\{[^}]*background(?:-color)?\s*:\s*(?:rgba?\(\s*255|#fff[0-9a-f]{0,3}\b|#f[0-9a-f]{5}\b)[^}]*\}/i.test(
      source.replace(
        /([.#][\w-]*(?:modal|sheet|card|toast|dialog|well)[\w-]*\s*\{)([^}]*)(\})/gi,
        (m, open, body, close) => (/(?:^|[;\s])color\s*:/i.test(body) ? `${open}${close}` : m)
      )
    );
  const explicitSurfaceInk = !hasMissingSurfaceInk;

  const hasButtonNowrap =
    /(?:button|\.(?:jui-)?[\w-]*btn[\w-]*)\s*\{[^}]*white-space\s*:\s*nowrap/i.test(source);
  const buttonWrapSafe = !hasButtonNowrap;

  // Flag bare unlayered global button/body resets outside @layer juicekit
  const hasBareReset =
    !/@layer\s+juicekit/i.test(source) &&
    /(?:^|\n|\})\s*(?:button|\*)\s*\{[^}]*margin\s*:\s*0/i.test(source);

  // Deep runtime safety & hygiene checks (warn — only fire when buggy pattern exists)
  const pointerCaptureSafe =
    !/setPointerCapture\(/.test(source) || /try\s*\{[\s\S]{0,160}setPointerCapture/.test(source);
  const audioVisibilitySafe =
    !/new\s+(?:window\.)?(?:webkit)?AudioContext/.test(source) || /visibilitychange/.test(source);
  const audioGainSafe = !/\.gain\.value\s*=\s*[^;\n]*\*\s*(?:[2-9]|\d{2,})/.test(source);
  const noSdkMonkeyPatch =
    !/music\.ctx\s*=|\.healthBar\.audio\s*=\s*null|document\.body\.lastElementChild/.test(source);
  const noUncaughtStorage =
    !/localStorage\./.test(source) || /try\s*\{/.test(source) || /SafeStore/.test(source);
  const dtClamped =
    !(/requestAnimationFrame/.test(source) && /\b(?:dt|delta)\b/.test(source)) ||
    /Math\.min\(/.test(source);
  const dprCanvasSharp =
    !/getContext\(\s*['"]2d['"]\s*\)/.test(source) || /devicePixelRatio/.test(source);
  const reducedMotionSafe =
    !/requestAnimationFrame|@keyframes/.test(source) ||
    /prefers-reduced-motion|--j-juice/.test(source);

  // Canvas Craft & Game-Feel checks (info — drive craftScore & grade without breaking score)
  const has2dCanvas = /getContext\(\s*['"]2d['"]\s*\)/.test(source);
  const canvasShadingCraft =
    !has2dCanvas ||
    /createLinearGradient|createRadialGradient|shadowBlur|shadowColor|drawImage|createPattern/.test(
      source
    );
  const canvasParticleJuice =
    !has2dCanvas || /particles|crumbs|confetti|sparks|rings|burst|globalAlpha/i.test(source);
  const sceneTransitionPolish = /\.transition\(|SceneTransitions|jui-iris-transition/.test(source);
  const separateAudioVolumes =
    (/(?:musicVolume|jui-music-rng)/.test(source) && /(?:sfxVolume|jui-sfx-rng)/.test(source)) ||
    /SettingsDrawer/.test(source);

  if (!sdkScriptsLoaded) {
    const missing = [
      ...(missingCore ? ['juicekit.min.js'] : []),
      ...(missingUi ? ['juicekit-ui.min.js'] : []),
    ].join(', ');
    issues.push({
      id: 'missing-sdk-script',
      severity: 'error',
      message: `Code references Juice/JuiceUI but missing script/import for ${missing}. Load via CDN <script src>, local <script src>, ESM import, or module bundler.`,
    });
  }
  if (!hasViewportFit) {
    issues.push({
      id: 'viewport-fit',
      severity: 'error',
      message: 'Missing viewport-fit=cover in <meta name="viewport"> for notch/cutout safety.',
    });
  }
  if (!hasTouchAction) {
    issues.push({
      id: 'touch-action',
      severity: 'error',
      message: 'Missing touch-action: none (or .jui-touch / JuiceKit core) for mobile controls.',
    });
  }
  if (!hasOverlay || !hasPointerPass) {
    issues.push({
      id: 'overlay-passthrough',
      severity: 'error',
      message: 'Missing #juice-overlay with pointer-events: none pass-through.',
    });
  }
  if (!hasAudioUnlock) {
    issues.push({
      id: 'audio-unlock',
      severity: 'error',
      message: 'No Web Audio unlock mechanism (Juice.init / AudioEngine / AudioContext) detected.',
    });
  }
  if (!hasSafeArea) {
    issues.push({
      id: 'safe-area',
      severity: 'warn',
      message: 'Safe-area insets (--j-safe-* or safe-area-inset-*) not detected.',
    });
  }
  if (!hitTargetOk && smallTarget) {
    issues.push({
      id: 'touch-target-size',
      severity: 'error',
      message: `Detected explicit small target size (${smallTarget[1]}px < 44px minimum).`,
    });
  }
  if (hasBareReset) {
    issues.push({
      id: 'css-isolation',
      severity: 'warn',
      message: 'Unlayered global CSS reset detected; wrap styles in @layer juicekit.',
    });
  }
  if (hasGoogleFonts) {
    issues.push({
      id: 'offline-fonts',
      severity: 'warn',
      message: 'External Google Fonts CDN detected; use system fonts for offline playable ads.',
    });
  }
  if (!modalScrollSafe) {
    issues.push({
      id: 'modal-scroll-safe',
      severity: 'warn',
      message:
        'Scrollable container (overflow-y: auto/scroll) detected without touch-action: pan-y; parent touch-action: none will block mobile scrolling.',
    });
  }
  if (!explicitSurfaceInk) {
    issues.push({
      id: 'explicit-surface-ink',
      severity: 'warn',
      message:
        'Hardcoded light modal/card/toast surface background detected without an explicit dark color declaration; dark theme tokens can bleed unreadable text.',
    });
  }
  if (!buttonWrapSafe) {
    issues.push({
      id: 'button-wrap-safe',
      severity: 'warn',
      message:
        'Button rule sets white-space: nowrap; allow text wrapping (white-space: normal) to prevent overflow on narrow portrait modals.',
    });
  }
  if (!pointerCaptureSafe) {
    issues.push({
      id: 'unsafe-pointer-capture',
      severity: 'warn',
      message: 'setPointerCapture() called without a surrounding try/catch guard.',
    });
  }
  if (!audioVisibilitySafe) {
    issues.push({
      id: 'audio-visibility-recovery',
      severity: 'warn',
      message: 'Custom AudioContext detected without visibilitychange resume/suspend recovery.',
    });
  }
  if (!audioGainSafe) {
    issues.push({
      id: 'audio-gain-clipping',
      severity: 'warn',
      message: 'Audio gain value multiplied by >= 2x; keep gain <= 1.0 to avoid clipping.',
    });
  }
  if (!noSdkMonkeyPatch) {
    issues.push({
      id: 'sdk-monkey-patch',
      severity: 'warn',
      message:
        'Detected JuiceKit internal monkey-patch (music.ctx / .healthBar.audio / document.body.lastElementChild). Use official SDK APIs instead.',
    });
  }
  if (!noUncaughtStorage) {
    issues.push({
      id: 'uncaught-local-storage',
      severity: 'warn',
      message: 'localStorage accessed without try/catch or SafeStore fallback.',
    });
  }
  if (!dtClamped) {
    issues.push({
      id: 'unclamped-delta-time',
      severity: 'warn',
      message: 'requestAnimationFrame loop computes dt/delta without Math.min() clamping.',
    });
  }
  if (!dprCanvasSharp) {
    issues.push({
      id: 'missing-dpr-scaling',
      severity: 'warn',
      message: '2D canvas rendering detected without devicePixelRatio HiDPI scaling.',
    });
  }
  if (!reducedMotionSafe) {
    issues.push({
      id: 'reduced-motion-support',
      severity: 'warn',
      message: 'Animations detected without prefers-reduced-motion or --j-juice handling.',
    });
  }
  if (!canvasShadingCraft) {
    issues.push({
      id: 'flat-canvas-primitives',
      severity: 'info',
      message:
        '2D canvas appears to use flat fills only; add gradients, bevels, shadows, or sprites for store-grade polish.',
    });
  }
  if (!canvasParticleJuice) {
    issues.push({
      id: 'missing-canvas-particles',
      severity: 'info',
      message:
        'No particle/burst/alpha feedback detected on 2D canvas; add shatter/spark/ring juice on actions.',
    });
  }
  if (!sceneTransitionPolish) {
    issues.push({
      id: 'missing-scene-transitions',
      severity: 'info',
      message:
        'No scene transition detected; use Juice.transition(...) or SceneTransitions between game screens.',
    });
  }
  if (!separateAudioVolumes) {
    issues.push({
      id: 'single-channel-audio',
      severity: 'info',
      message:
        'Independent Music and SFX volume controls not detected; use SettingsDrawer({ audio, music }).',
    });
  }
  if (!gecExecutableShell) {
    issues.push({
      id: 'gec-executable-shell',
      severity: 'info',
      message:
        'Declares GEC profile "arcade-meta" without mounting an executable shell (mountProExperienceShell / mountArcadeShell / data-gec-screen). Headless state machines alone do not render Home, Daily Reward, or Level Select.',
    });
  }

  const checks: Record<string, boolean> = {
    viewportFit: hasViewportFit,
    touchAction: hasTouchAction,
    overlayPassthrough: hasOverlay && hasPointerPass,
    audioUnlock: hasAudioUnlock,
    safeArea: hasSafeArea,
    hitTargets: hitTargetOk,
    cssIsolation: !hasBareReset,
    offlineFonts: !hasGoogleFonts,
    sdkScriptsLoaded,
    webMcp: hasWebMcp,
    gecContract: hasGecContract,
    gecExecutableShell,
    modalScrollSafe,
    explicitSurfaceInk,
    buttonWrapSafe,
    pointerCaptureSafe,
    audioVisibilitySafe,
    audioGainSafe,
    noSdkMonkeyPatch,
    noUncaughtStorage,
    dtClamped,
    dprCanvasSharp,
    reducedMotionSafe,
    canvasShadingCraft,
    canvasParticleJuice,
    sceneTransitionPolish,
    separateAudioVolumes,
  };

  const categories: AuditCategories = {
    shell: pctOf([
      hasViewportFit,
      hasSafeArea,
      !hasBareReset,
      !hasGoogleFonts,
      noUncaughtStorage,
      noSdkMonkeyPatch,
      sdkScriptsLoaded,
    ]),
    input: pctOf([hasTouchAction, hitTargetOk, pointerCaptureSafe, modalScrollSafe]),
    audio: pctOf([hasAudioUnlock, audioVisibilitySafe, audioGainSafe, separateAudioVolumes]),
    ui: pctOf([
      hasOverlay && hasPointerPass,
      explicitSurfaceInk,
      buttonWrapSafe,
      reducedMotionSafe,
    ]),
    canvasCraft: pctOf([dprCanvasSharp, dtClamped, canvasShadingCraft, canvasParticleJuice]),
    experience: pctOf([hasGecContract, hasWebMcp, sceneTransitionPolish]),
  };

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warn').length;
  const score = Math.max(0, 100 - errorCount * 20 - warnCount * 5);

  const craftAvg = pctOf([
    hasGecContract,
    hasWebMcp,
    canvasShadingCraft,
    canvasParticleJuice,
    sceneTransitionPolish,
    separateAudioVolumes,
    dprCanvasSharp,
    reducedMotionSafe,
  ]);
  const craftScore = Math.round(score * 0.5 + craftAvg * 0.5);
  const grade = gradeFromScore(craftScore);

  return {
    passed: errorCount === 0,
    score,
    craftScore,
    grade,
    categories,
    checks,
    issues,
  };
}
