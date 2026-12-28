import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dist-lib/**',
      'dist-oss/**',
      'dist-android/**',
      '**/.next/**',
      'apps/docs/out/**',
      'apps/docs/public/kit/**',
      'packages/templates/demos/picnic-march/**',
      'packages/templates/demos/sunburst-hop/**',
      'packages/templates/demos/frost-bros/**',
      'packages/templates/demos/vault-breaker/**',
      'packages/templates/demos/arcade-pack/**',
      'apps/demo-picnic-march/src/game/engine.ts',
      'apps/demo-picnic-march/src/components/JuiceOverlay.tsx',
      'apps/demo-sunburst-hop/**',
      'apps/demo-frost-bros/**',
      'apps/demo-vault-breaker/**',
      'apps/demo-arcade-pack/**',
      'apps/edge/src/generated/**',
      'apps/docs/next-env.d.ts',
      '**/node_modules/**',
      'prototypes/**',
      'coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.mjs'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        URL: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
      },
    },
  },
  {
    files: ['packages/registry/src/components/**/*.js', 'packages/registry/preview/**/*.js'],
    languageOptions: {
      globals: {
        window: 'readonly',
        document: 'readonly',
        navigator: 'readonly',
        HTMLElement: 'readonly',
        requestAnimationFrame: 'readonly',
        cancelAnimationFrame: 'readonly',
        ResizeObserver: 'readonly',
        MediaRecorder: 'readonly',
        URL: 'readonly',
        Blob: 'readonly',
        performance: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        getComputedStyle: 'readonly',
        CustomEvent: 'readonly',
        Event: 'readonly',
        console: 'readonly',
        fetch: 'readonly',
        localStorage: 'readonly',
        AudioContext: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['packages/**/*.ts', 'apps/**/*.ts', 'brand.config.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  }
);
