import type { SkinPack } from '@alamiasoft/juicekit-schema';
import { createParametricFrame } from './parametric-svg.js';

export const REFERENCE_SKIN_PACKS: SkinPack[] = [
  {
    version: 1,
    id: 'parchment-rpg',
    name: 'Parchment & Carved Oak RPG',
    unstyled: true,
    fontPack: 'fantasy-rpg',
    tokens: {
      '--j-primary': '#8B1E24',
      '--j-secondary': '#9B6A30',
      '--j-accent': '#D4AF37',
      '--j-bg': '#2C1E12',
      '--j-surface': '#F4E7C8',
      '--j-text': '#34200F',
      '--j-radius': '6px',
    },
    slots: { root: 'rpg-panel', button: 'rpg-wax-seal' },
    frames: {
      panel: createParametricFrame('parchment-wood', {
        primary: '#9B6A30',
        accent: '#D4AF37',
        surface: '#F4E7C8',
        border: '#4A2E16',
      }).nineSlice,
    },
  },
  {
    version: 1,
    id: 'swiss-editorial',
    name: 'Swiss Editorial Flat',
    unstyled: true,
    fontPack: 'editorial-minimal',
    tokens: {
      '--j-primary': '#DC2626',
      '--j-secondary': '#18181B',
      '--j-accent': '#0F766E',
      '--j-bg': '#FAFAF9',
      '--j-surface': '#FFFFFF',
      '--j-text': '#18181B',
      '--j-radius': '0px',
    },
    slots: { root: 'ed-sheet', button: 'ed-rule-btn' },
    frames: {},
  },
  {
    version: 1,
    id: 'tactical-brass',
    name: 'Tactical Brass Tabletop',
    unstyled: true,
    fontPack: 'serif',
    tokens: {
      '--j-primary': '#D4AF37',
      '--j-secondary': '#C0392B',
      '--j-accent': '#2ECC71',
      '--j-bg': '#092117',
      '--j-surface': '#102C20',
      '--j-text': '#F6F1DF',
      '--j-radius': '10px',
    },
    slots: { root: 'tt-felt', button: 'tt-brass-btn' },
    frames: {
      panel: createParametricFrame('tabletop-brass', {
        primary: '#2ECC71',
        accent: '#D4AF37',
        surface: '#102C20',
        border: '#071710',
      }).nineSlice,
    },
  },
  {
    version: 1,
    id: 'retro-cartridge',
    name: '16-Bit Pixel Cartridge',
    unstyled: true,
    fontPack: 'pixel',
    tokens: {
      '--j-primary': '#38BDF8',
      '--j-secondary': '#F43F5E',
      '--j-accent': '#FACC15',
      '--j-bg': '#0F172A',
      '--j-surface': '#1E293B',
      '--j-text': '#F8FAFC',
      '--j-radius': '0px',
    },
    slots: { root: 'px-box', button: 'px-btn' },
    frames: {
      panel: createParametricFrame('pixel-bevel', {
        primary: '#38BDF8',
        accent: '#FACC15',
        surface: '#1E293B',
        border: '#020617',
      }).nineSlice,
    },
  },
];
