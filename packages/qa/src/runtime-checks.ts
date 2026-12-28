export interface RectBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RectOverlap {
  a: string;
  b: string;
  overlapWidth: number;
  overlapHeight: number;
  overlapAreaPx: number;
}

export interface RuntimeExperienceSnapshot {
  viewport: { width: number; height: number };
  hudBoxes: RectBox[];
  screensVisited: string[];
  requiredScreens?: string[];
  mobileTelemetryVisible: boolean;
  touchBarVisible: boolean;
  inputProfile: 'direct-touch' | 'dpad-action' | 'hybrid';
  showTouchControlsOverride?: boolean;
}

export interface RuntimeExperienceIssue {
  id: string;
  severity: 'error' | 'warn';
  message: string;
}

export interface RuntimeExperienceReport {
  passed: boolean;
  overlaps: RectOverlap[];
  issues: RuntimeExperienceIssue[];
}

export function detectRectOverlaps(boxes: RectBox[], tolerancePx = 1): RectOverlap[] {
  const overlaps: RectOverlap[] = [];
  for (let i = 0; i < boxes.length; i += 1) {
    const a = boxes[i]!;
    if (a.width <= 0 || a.height <= 0) continue;
    for (let j = i + 1; j < boxes.length; j += 1) {
      const b = boxes[j]!;
      if (b.width <= 0 || b.height <= 0) continue;
      const overlapWidth = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const overlapHeight = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (overlapWidth > tolerancePx && overlapHeight > tolerancePx) {
        overlaps.push({
          a: a.id,
          b: b.id,
          overlapWidth: Math.round(overlapWidth * 100) / 100,
          overlapHeight: Math.round(overlapHeight * 100) / 100,
          overlapAreaPx: Math.round(overlapWidth * overlapHeight),
        });
      }
    }
  }
  return overlaps;
}

export function auditRuntimeExperience(
  snapshot: RuntimeExperienceSnapshot
): RuntimeExperienceReport {
  const issues: RuntimeExperienceIssue[] = [];
  const overlaps = detectRectOverlaps(snapshot.hudBoxes);

  for (const ov of overlaps) {
    issues.push({
      id: 'hud-overlap',
      severity: 'error',
      message: `HUD collision: "${ov.a}" overlaps "${ov.b}" by ${ov.overlapWidth}×${ov.overlapHeight}px (${ov.overlapAreaPx}px²).`,
    });
  }

  for (const box of snapshot.hudBoxes) {
    if (box.x < -1 || box.x + box.width > snapshot.viewport.width + 1) {
      issues.push({
        id: 'hud-overflow-x',
        severity: 'error',
        message: `HUD element "${box.id}" overflows horizontal viewport (${snapshot.viewport.width}px).`,
      });
    }
  }

  const requiredScreens = snapshot.requiredScreens ?? ['launch', 'home', 'playing'];
  for (const screen of requiredScreens) {
    if (!snapshot.screensVisited.includes(screen)) {
      issues.push({
        id: 'missing-gec-screen',
        severity: 'error',
        message: `Required GEC screen "${screen}" was never visited during runtime journey.`,
      });
    }
  }

  if (snapshot.viewport.width < 920 && !snapshot.mobileTelemetryVisible) {
    issues.push({
      id: 'missing-mobile-telemetry',
      severity: 'error',
      message: 'Mobile viewport (< 920px) is missing visible gameplay telemetry strip.',
    });
  }

  const expectedTouchBar =
    typeof snapshot.showTouchControlsOverride === 'boolean'
      ? snapshot.showTouchControlsOverride
      : snapshot.inputProfile === 'dpad-action';
  if (snapshot.touchBarVisible !== expectedTouchBar) {
    issues.push({
      id: 'unexpected-touch-bar-visibility',
      severity: 'warn',
      message: `Touch bar visibility (${snapshot.touchBarVisible}) does not match inputProfile "${snapshot.inputProfile}" default (${expectedTouchBar}).`,
    });
  }

  return {
    passed: issues.every((i) => i.severity !== 'error'),
    overlaps,
    issues,
  };
}
