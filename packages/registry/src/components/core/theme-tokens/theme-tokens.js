export const PRESETS = ['cyber', 'clay', 'scifi', 'tabletop', 'vapor', 'nordic', 'sunset', 'acid'];

export class ThemeTokens {
  apply(preset = 'cyber', root = document.getElementById('juice-overlay')) {
    if (root) root.setAttribute('data-theme', preset);
  }
}
