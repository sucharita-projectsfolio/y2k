import type { BasicAdjustments, ColourAdjustments } from '../editor/types';

export interface ExperimentalColourPalette {
  id: string;
  name: string;
  swatch: [string, string, string];
  basic: Partial<BasicAdjustments>;
  colour: Partial<ColourAdjustments>;
}

export const EXPERIMENTAL_COLOUR_PALETTES: ExperimentalColourPalette[] = [
  {
    id: 'muted-purple',
    name: 'Muted Purple',
    swatch: ['#3a2c47', '#866e96', '#d8c9e0'],
    basic: { temperature: -16, tint: 28, saturation: -26, fade: 18, exposure: 4 },
    colour: { shadowTintR: 20, shadowTintG: -8, shadowTintB: 32, highlightTintR: 10, highlightTintB: 22, purpleHighlightCast: 28 },
  },
  {
    id: 'dusty-lavender',
    name: 'Dusty Lavender',
    swatch: ['#574b68', '#a393b8', '#e6def0'],
    basic: { temperature: -12, tint: 22, saturation: -22, fade: 26, exposure: 10 },
    colour: { shadowTintR: 16, shadowTintB: 28, highlightTintR: 14, highlightTintG: 6, highlightTintB: 24, purpleHighlightCast: 34 },
  },
  {
    id: 'magenta-shadows',
    name: 'Magenta Shadows',
    swatch: ['#4d163c', '#9c4c80', '#e3bfd2'],
    basic: { tint: 38, contrast: 14, saturation: -10, shadowCrush: 18 },
    colour: { shadowTintR: 40, shadowTintG: -16, shadowTintB: 28, greenMagentaCast: 34 },
  },
  {
    id: 'blue-violet-highlights',
    name: 'Blue-Violet Highlights',
    swatch: ['#20223d', '#6e72a8', '#cfc8ff'],
    basic: { temperature: -28, tint: 18, highlights: 24, fade: 14 },
    colour: { highlightTintR: 14, highlightTintG: -4, highlightTintB: 36, purpleHighlightCast: 38, blueChannel: 16 },
  },
  {
    id: 'washed-out-pink',
    name: 'Washed-Out Pink',
    swatch: ['#735362', '#cca4b6', '#f7e5ec'],
    basic: { exposure: 16, saturation: -24, tint: 30, fade: 30, highlightClip: 24 },
    colour: { redChannel: 16, highlightTintR: 28, highlightTintG: 6, highlightTintB: 16 },
  },
  {
    id: 'cold-cyan',
    name: 'Cold Cyan',
    swatch: ['#163442', '#5b9fb0', '#c8eef5'],
    basic: { temperature: -42, tint: -10, saturation: -22, exposure: 8 },
    colour: { cyanShadowCast: 42, redChannel: -18, blueChannel: 24 },
  },
  {
    id: 'faded-silver',
    name: 'Faded Silver',
    swatch: ['#3c4048', '#8d949e', '#dce1e8'],
    basic: { saturation: -68, contrast: -10, fade: 28, exposure: 10 },
    colour: { shadowTintB: 10, highlightTintB: 12 },
  },
  {
    id: 'green-digital-cast',
    name: 'Green Digital Cast',
    swatch: ['#1d3629', '#618f75', '#cde0d0'],
    basic: { tint: -36, temperature: 8, saturation: -20, fade: 14 },
    colour: { greenChannel: 18, greenMagentaCast: -36, shadowTintG: 26 },
  },
  {
    id: 'warm-amber',
    name: 'Warm Amber',
    swatch: ['#4d2f14', '#b88246', '#f2d9b6'],
    basic: { temperature: 42, tint: 4, saturation: -10, fade: 16 },
    colour: { redChannel: 18, greenChannel: 6, blueChannel: -24, highlightTintR: 22, highlightTintG: 12 },
  },
  {
    id: 'dirty-yellow',
    name: 'Dirty Yellow',
    swatch: ['#4a431b', '#a39649', '#e3db9f'],
    basic: { temperature: 34, tint: -16, saturation: -26, fade: 20, contrast: -6 },
    colour: { redChannel: 10, greenChannel: 12, blueChannel: -30, shadowTintG: 12, shadowTintR: 8 },
  },
  {
    id: 'blue-grey',
    name: 'Blue-Grey',
    swatch: ['#2b3340', '#6d7c91', '#c7d1de'],
    basic: { temperature: -24, saturation: -42, fade: 20 },
    colour: { shadowTintB: 22, highlightTintB: 12, redChannel: -8 },
  },
  {
    id: 'pale-rose',
    name: 'Pale Rose',
    swatch: ['#59434b', '#c299a8', '#f0dce3'],
    basic: { temperature: 10, tint: 24, saturation: -30, fade: 28, exposure: 12 },
    colour: { highlightTintR: 22, highlightTintB: 10, shadowTintR: 12 },
  },
  {
    id: 'deep-violet',
    name: 'Deep Violet',
    swatch: ['#1e1036', '#613c94', '#c1a6e8'],
    basic: { exposure: -10, contrast: 20, tint: 28, temperature: -24, shadowCrush: 24 },
    colour: { shadowTintR: 24, shadowTintG: -18, shadowTintB: 42, purpleHighlightCast: 26 },
  },
  {
    id: 'desaturated-red',
    name: 'Desaturated Red',
    swatch: ['#472529', '#945d62', '#d9bec0'],
    basic: { saturation: -40, temperature: 14, tint: 16, fade: 20 },
    colour: { redChannel: 20, greenChannel: -10, blueChannel: -8, shadowTintR: 18 },
  },
  {
    id: 'old-lcd-green',
    name: 'Old LCD Green',
    swatch: ['#16261d', '#496e59', '#adc9b3'],
    basic: { tint: -38, saturation: -34, contrast: 8, fade: 22 },
    colour: { greenChannel: 22, shadowTintG: 30, highlightTintG: 16, blueChannel: -8 },
  },
  {
    id: 'mixed-rgb-cast',
    name: 'Mixed RGB Cast',
    swatch: ['#2d2042', '#528f8b', '#e6a8c5'],
    basic: { tint: 12, saturation: -6, contrast: 12 },
    colour: { shadowTintR: 20, shadowTintG: -14, shadowTintB: 32, highlightTintR: -10, highlightTintG: 20, highlightTintB: 18 },
  },
  {
    id: 'faded-cream',
    name: 'Faded Cream',
    swatch: ['#594f43', '#bfb19d', '#f5efe1'],
    basic: { temperature: 20, saturation: -32, fade: 34, exposure: 12, highlightClip: 18 },
    colour: { highlightTintR: 18, highlightTintG: 14, highlightTintB: -8 },
  },
  {
    id: 'dark-purple-shadows',
    name: 'Dark Purple Shadows',
    swatch: ['#1a0c26', '#563c6e', '#d1c2e0'],
    basic: { contrast: 18, shadowCrush: 32, tint: 24, exposure: -6 },
    colour: { shadowTintR: 26, shadowTintG: -18, shadowTintB: 38 },
  },
  {
    id: 'soft-blue-highlights',
    name: 'Soft Blue Highlights',
    swatch: ['#33394a', '#8aa7cc', '#ddebfa'],
    basic: { exposure: 10, temperature: -22, highlights: 18, fade: 22, saturation: -18 },
    colour: { highlightTintR: -6, highlightTintG: 8, highlightTintB: 30 },
  },
  {
    id: 'uneven-camera-wb',
    name: 'Uneven Camera WB',
    swatch: ['#3d2e29', '#73918c', '#e0d6b8'],
    basic: { unevenExposure: 44, temperature: -10, tint: -14, contrast: 8 },
    colour: { cyanShadowCast: 22, highlightTintR: 18, highlightTintG: 12, highlightTintB: -12 },
  },
];
