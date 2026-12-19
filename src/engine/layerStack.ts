import {
  DEFAULT_BLUR_SMEAR,
  DEFAULT_GEOMETRY,
  EffectLayer,
  LayerBlendMode,
  createDefaultSettings,
  type BlurSmearMode,
  type GeometryEffectMode,
} from '../editor/types';
import { EXPERIMENTAL_COLOUR_PALETTES } from '../presets/experimentalPalettes';
import { applyBlurSmearEffects } from './blurSmearEffects';
import { applyColorProcessing, clamp01, clampByte } from './colorProcessing';
import { applyCompressionAndDigitalEffects } from './compressionEffects';
import { applyFlashSimulation } from './flashSimulation';
import { applyGeometryEffects } from './geometryEffects';
import { applyOpticalEffects } from './opticalEffects';
import { applyDigitalDisplayEffects, applyResolutionSimulation } from './pixelEffects';
import { applySensorEffects } from './sensorEffects';

function blendChannel(base: number, layer: number, mode: LayerBlendMode): number {
  const b = base / 255;
  const l = layer / 255;
  switch (mode) {
    case 'screen':
      return (1 - (1 - b) * (1 - l)) * 255;
    case 'multiply':
      return b * l * 255;
    case 'overlay':
      return (b < 0.5 ? 2 * b * l : 1 - 2 * (1 - b) * (1 - l)) * 255;
    case 'soft-light':
      return ((1 - 2 * l) * b * b + 2 * l * b) * 255;
    case 'lighten':
      return Math.max(base, layer);
    case 'normal':
    default:
      return layer;
  }
}

export function blendPixelBuffers(
  base: Uint8ClampedArray,
  layer: Uint8ClampedArray,
  intensity01: number,
  mode: LayerBlendMode
): void {
  const alpha = clamp01(intensity01);
  if (alpha <= 0.001) return;
  const inv = 1 - alpha;
  const len = Math.min(base.length, layer.length);
  for (let i = 0; i < len; i += 4) {
    base[i] = clampByte(base[i] * inv + blendChannel(base[i], layer[i], mode) * alpha);
    base[i + 1] = clampByte(base[i + 1] * inv + blendChannel(base[i + 1], layer[i + 1], mode) * alpha);
    base[i + 2] = clampByte(base[i + 2] * inv + blendChannel(base[i + 2], layer[i + 2], mode) * alpha);
  }
}

export function applyEffectLayerStack(
  initialData: Uint8ClampedArray,
  initialW: number,
  initialH: number,
  layers: EffectLayer[],
  enabled: boolean,
  seed = 2004
): { data: Uint8ClampedArray; width: number; height: number } {
  if (!enabled || !layers || layers.length === 0) {
    return { data: initialData, width: initialW, height: initialH };
  }

  let current = initialData;
  let curW = initialW;
  let curH = initialH;
  const defaults = createDefaultSettings();

  for (let idx = 0; idx < layers.length; idx++) {
    const layer = layers[idx];
    if (!layer.enabled || layer.intensity <= 0.5) continue;
    const strength = clamp01(layer.intensity / 100);

    if (layer.kind === 'geometry') {
      const mode = String(layer.params.effect || 'vertical-stretch') as GeometryEffectMode;
      const res = applyGeometryEffects(
        current,
        curW,
        curH,
        {
          ...DEFAULT_GEOMETRY,
          effect: mode,
          strength: Number(layer.params.strength ?? 55),
          scaleX: Number(layer.params.scaleX ?? 1),
          scaleY: Number(layer.params.scaleY ?? 1),
          repeatCount: Number(layer.params.repeatCount ?? 1),
          panelSpacing: Number(layer.params.panelSpacing ?? 0),
          intensity: layer.intensity,
        },
        true
      );
      if (res.width !== curW || res.height !== curH) {
        current = res.data;
        curW = res.width;
        curH = res.height;
      } else {
        blendPixelBuffers(current, res.data, strength, layer.blendMode);
      }
      continue;
    }

    const work = new Uint8ClampedArray(current);

    if (layer.kind === 'blur-smear') {
      applyBlurSmearEffects(
        work,
        curW,
        curH,
        {
          ...DEFAULT_BLUR_SMEAR,
          mode: String(layer.params.mode || 'soft-diffusion') as BlurSmearMode,
          intensity: 100,
          radius: Number(layer.params.radius ?? 42),
          direction: Number(layer.params.direction ?? 0),
          offset: Number(layer.params.offset ?? 32),
          blend: 100,
        },
        true
      );
    } else if (layer.kind === 'experimental-colour') {
      const palId = String(layer.params.paletteId || 'muted-purple');
      const pal = EXPERIMENTAL_COLOUR_PALETTES.find((p) => p.id === palId) || EXPERIMENTAL_COLOUR_PALETTES[0];
      applyColorProcessing(
        work,
        curW,
        curH,
        { ...defaults.basic, ...pal.basic },
        { ...defaults.colour, ...pal.colour },
        true,
        true
      );
    } else if (layer.kind === 'flash') {
      applyFlashSimulation(
        work,
        curW,
        curH,
        {
          ...defaults.flash,
          strength: Number(layer.params.strength ?? 60),
          hotspot: Number(layer.params.hotspot ?? 48),
          warmth: Number(layer.params.warmth ?? 14),
          backgroundDarkness: Number(layer.params.backgroundDarkness ?? 22),
          skinOverexposure: Number(layer.params.skinOverexposure ?? 25),
        },
        true
      );
    } else if (layer.kind === 'degradation') {
      const dig = {
        ...defaults.digital,
        jpegDegradation: Number(layer.params.jpegDegradation ?? 48),
        chromaSubsampling: Number(layer.params.chromaSubsampling ?? 40),
        chromaBleed: Number(layer.params.chromaBleed ?? 28),
        horizontalDisplacement: Number(layer.params.horizontalDisplacement ?? 0),
        channelMisalignment: Number(layer.params.channelMisalignment ?? 0),
        colorBanding: Number(layer.params.colorBanding ?? 12),
      };
      const tex = {
        ...defaults.texture,
        virtualResolution: Number(layer.params.virtualResolution ?? 0),
        pixelSize: Number(layer.params.pixelSize ?? 1),
        samplingMode: (layer.params.samplingMode as 'nearest' | 'bilinear' | 'bicubic') || 'bilinear',
      };
      applyResolutionSimulation(work, curW, curH, tex, dig, true, true);
      applyDigitalDisplayEffects(work, curW, curH, dig, true);
      applyCompressionAndDigitalEffects(work, curW, curH, dig, true, seed + idx * 17);
    } else if (layer.kind === 'optics') {
      applyOpticalEffects(
        work,
        curW,
        curH,
        {
          ...defaults.optics,
          bloom: Number(layer.params.bloom ?? 45),
          halation: Number(layer.params.halation ?? 22),
          lensHaze: Number(layer.params.lensHaze ?? 24),
          rgbShift: Number(layer.params.rgbShift ?? 0),
          chromaticAberration: Number(layer.params.chromaticAberration ?? 12),
          lightLeak: Number(layer.params.lightLeak ?? 0),
          lightLeakColor: (layer.params.lightLeakColor as 'purple' | 'blue' | 'amber' | 'magenta' | 'cyan') || 'purple',
        },
        defaults.texture,
        true,
        false
      );
    } else if (layer.kind === 'texture') {
      applySensorEffects(
        work,
        curW,
        curH,
        {
          ...defaults.texture,
          grainAmount: Number(layer.params.grainAmount ?? 38),
          colorNoise: Number(layer.params.colorNoise ?? 26),
          grainSize: Number(layer.params.grainSize ?? 1.4),
          lowLightBoost: Number(layer.params.lowLightBoost ?? 45),
        },
        true,
        seed + idx * 31
      );
    }

    blendPixelBuffers(current, work, strength, layer.blendMode);
  }

  return { data: current, width: curW, height: curH };
}

export interface StarterLook {
  id: string;
  code: string;
  name: string;
  description: string;
  layers: EffectLayer[];
}

export const STARTER_LOOKS: StarterLook[] = [
  {
    id: 'look-a',
    code: 'LOOK A',
    name: 'Tall Purple JPEG',
    description: 'Vertical Stretch + Muted Purple + Soft Blur + JPEG Compression',
    layers: [
      { id: 'la-1', name: 'Vertical Stretch', kind: 'geometry', enabled: true, intensity: 88, blendMode: 'normal', params: { effect: 'vertical-stretch', strength: 62 } },
      { id: 'la-2', name: 'Muted Purple Cast', kind: 'experimental-colour', enabled: true, intensity: 86, blendMode: 'normal', params: { paletteId: 'muted-purple' } },
      { id: 'la-3', name: 'Soft Gaussian Blur', kind: 'blur-smear', enabled: true, intensity: 52, blendMode: 'normal', params: { mode: 'gaussian-blur', radius: 34 } },
      { id: 'la-4', name: 'JPEG Compression', kind: 'degradation', enabled: true, intensity: 74, blendMode: 'normal', params: { jpegDegradation: 62, chromaSubsampling: 46, chromaBleed: 30 } },
    ],
  },
  {
    id: 'look-b',
    code: 'LOOK B',
    name: 'Double Portrait Flash',
    description: 'Double Portrait + Magenta Shadows + Flash Bloom + Digital Grain',
    layers: [
      { id: 'lb-1', name: 'Double Portrait', kind: 'geometry', enabled: true, intensity: 100, blendMode: 'normal', params: { effect: 'double-portrait', repeatCount: 2, panelSpacing: 4 } },
      { id: 'lb-2', name: 'Magenta Shadows', kind: 'experimental-colour', enabled: true, intensity: 82, blendMode: 'normal', params: { paletteId: 'magenta-shadows' } },
      { id: 'lb-3', name: 'Flash Bloom', kind: 'optics', enabled: true, intensity: 72, blendMode: 'screen', params: { bloom: 58, halation: 28, lensHaze: 18 } },
      { id: 'lb-4', name: 'Digital Grain', kind: 'texture', enabled: true, intensity: 64, blendMode: 'normal', params: { grainAmount: 42, colorNoise: 30 } },
    ],
  },
  {
    id: 'look-c',
    code: 'LOOK C',
    name: 'Blue Smear Lo-Res',
    description: 'Horizontal Pixel Smear + Cold Cyan + Low Resolution + RGB Separation',
    layers: [
      { id: 'lc-1', name: 'Horizontal Smear', kind: 'blur-smear', enabled: true, intensity: 70, blendMode: 'normal', params: { mode: 'pixel-smear', radius: 48, direction: 0 } },
      { id: 'lc-2', name: 'Cold Cyan Cast', kind: 'experimental-colour', enabled: true, intensity: 84, blendMode: 'normal', params: { paletteId: 'cold-cyan' } },
      { id: 'lc-3', name: 'Low-Res Webcam', kind: 'degradation', enabled: true, intensity: 78, blendMode: 'normal', params: { virtualResolution: 240, jpegDegradation: 46, samplingMode: 'nearest' } },
      { id: 'lc-4', name: 'RGB Separation', kind: 'optics', enabled: true, intensity: 68, blendMode: 'normal', params: { rgbShift: 52, chromaticAberration: 36, bloom: 20 } },
    ],
  },
  {
    id: 'look-d',
    code: 'LOOK D',
    name: 'Mirror Repeat Haze',
    description: 'Vertical Mirror Repeat + Faded Cream + Purple Haze + Old Webcam Texture',
    layers: [
      { id: 'ld-1', name: 'Vertical Mirror Repeat', kind: 'geometry', enabled: true, intensity: 100, blendMode: 'normal', params: { effect: 'vertical-mirror-repeat', panelSpacing: 2 } },
      { id: 'ld-2', name: 'Faded Highlights', kind: 'experimental-colour', enabled: true, intensity: 66, blendMode: 'soft-light', params: { paletteId: 'faded-cream' } },
      { id: 'ld-3', name: 'Purple Haze', kind: 'optics', enabled: true, intensity: 78, blendMode: 'screen', params: { lensHaze: 48, lightLeak: 46, lightLeakColor: 'purple', bloom: 38 } },
      { id: 'ld-4', name: 'Webcam Sensor Grain', kind: 'texture', enabled: true, intensity: 66, blendMode: 'normal', params: { grainAmount: 44, colorNoise: 34, lowLightBoost: 60 } },
    ],
  },
  {
    id: 'look-e',
    code: 'LOOK E',
    name: 'Elongated Lavender Blog',
    description: 'Portrait Elongation + Soft Focus + Dusty Lavender + Early Internet Compression',
    layers: [
      { id: 'le-1', name: 'Portrait Elongation', kind: 'geometry', enabled: true, intensity: 92, blendMode: 'normal', params: { effect: 'portrait-elongation', strength: 70 } },
      { id: 'le-2', name: 'Soft Focus Diffusion', kind: 'blur-smear', enabled: true, intensity: 58, blendMode: 'normal', params: { mode: 'soft-diffusion', radius: 38 } },
      { id: 'le-3', name: 'Dusty Lavender', kind: 'experimental-colour', enabled: true, intensity: 88, blendMode: 'normal', params: { paletteId: 'dusty-lavender' } },
      { id: 'le-4', name: 'Internet Compression', kind: 'degradation', enabled: true, intensity: 70, blendMode: 'normal', params: { jpegDegradation: 54, chromaSubsampling: 42, channelMisalignment: 24 } },
    ],
  },
  {
    id: 'look-f',
    code: 'LOOK F',
    name: 'Purikura 4-Cut Pink',
    description: '4-Panel Mirror + Washed-Out Pink + Soft Bloom + Direct Flash',
    layers: [
      { id: 'lf-1', name: 'Four Panel Mirror', kind: 'geometry', enabled: true, intensity: 100, blendMode: 'normal', params: { effect: 'four-panel-mirror', panelSpacing: 4 } },
      { id: 'lf-2', name: 'Washed-Out Pink', kind: 'experimental-colour', enabled: true, intensity: 84, blendMode: 'normal', params: { paletteId: 'washed-out-pink' } },
      { id: 'lf-3', name: 'Soft Highlight Bloom', kind: 'blur-smear', enabled: true, intensity: 56, blendMode: 'screen', params: { mode: 'soft-bloom', radius: 36 } },
      { id: 'lf-4', name: 'Booth Flash', kind: 'flash', enabled: true, intensity: 64, blendMode: 'screen', params: { strength: 54, hotspot: 56, warmth: 14 } },
    ],
  },
  {
    id: 'look-g',
    code: 'LOOK G',
    name: 'Rave Flash Echo',
    description: 'Motion Echo + Magenta Shadows + Hard Flash + ISO Grain',
    layers: [
      { id: 'lg-1', name: 'Motion Echo Trails', kind: 'blur-smear', enabled: true, intensity: 78, blendMode: 'normal', params: { mode: 'motion-echo', radius: 52, offset: 54, direction: 20 } },
      { id: 'lg-2', name: 'Magenta Shadows', kind: 'experimental-colour', enabled: true, intensity: 88, blendMode: 'normal', params: { paletteId: 'magenta-shadows' } },
      { id: 'lg-3', name: 'Direct Club Flash', kind: 'flash', enabled: true, intensity: 82, blendMode: 'screen', params: { strength: 74, hotspot: 68, backgroundDarkness: 46 } },
      { id: 'lg-4', name: 'High-ISO Club Grain', kind: 'texture', enabled: true, intensity: 72, blendMode: 'normal', params: { grainAmount: 48, colorNoise: 42, lowLightBoost: 72 } },
    ],
  },
  {
    id: 'look-h',
    code: 'LOOK H',
    name: 'MiniDV Signal Tear',
    description: 'Pixel Displacement + Old LCD Green + RGB Ghost Trails + Channel Slip',
    layers: [
      { id: 'lh-1', name: 'Pixel Displacement', kind: 'geometry', enabled: true, intensity: 94, blendMode: 'normal', params: { effect: 'pixel-displacement', strength: 68 } },
      { id: 'lh-2', name: 'Old LCD Green', kind: 'experimental-colour', enabled: true, intensity: 80, blendMode: 'normal', params: { paletteId: 'old-lcd-green' } },
      { id: 'lh-3', name: 'RGB Ghost Trails', kind: 'blur-smear', enabled: true, intensity: 64, blendMode: 'normal', params: { mode: 'rgb-ghost-trails', offset: 44, direction: 0 } },
      { id: 'lh-4', name: 'Tape Channel Slip', kind: 'degradation', enabled: true, intensity: 84, blendMode: 'normal', params: { channelMisalignment: 62, horizontalDisplacement: 54, jpegDegradation: 50 } },
    ],
  },
  {
    id: 'look-i',
    code: 'LOOK I',
    name: 'Poolroom Liminal Haze',
    description: 'Perspective Pull + Cold Cyan + Dreamy Haze + Lens Fog Bloom',
    layers: [
      { id: 'li-1', name: 'Perspective Pull', kind: 'geometry', enabled: true, intensity: 86, blendMode: 'normal', params: { effect: 'perspective-pull', strength: 48 } },
      { id: 'li-2', name: 'Cold Cyan Cast', kind: 'experimental-colour', enabled: true, intensity: 82, blendMode: 'normal', params: { paletteId: 'cold-cyan' } },
      { id: 'li-3', name: 'Dreamy Haze', kind: 'blur-smear', enabled: true, intensity: 62, blendMode: 'normal', params: { mode: 'dreamy-haze', radius: 46 } },
      { id: 'li-4', name: 'Foggy Optics', kind: 'optics', enabled: true, intensity: 74, blendMode: 'screen', params: { bloom: 52, lensHaze: 44, chromaticAberration: 16 } },
    ],
  },
  {
    id: 'look-j',
    code: 'LOOK J',
    name: 'Cursed Tall Twin',
    description: 'Double Portrait + Extreme Stretch + Deep Violet + Uneven Blur',
    layers: [
      { id: 'lj-1', name: 'Double Portrait', kind: 'geometry', enabled: true, intensity: 100, blendMode: 'normal', params: { effect: 'double-portrait', repeatCount: 2, panelSpacing: 2 } },
      { id: 'lj-2', name: 'Extreme Vertical Stretch', kind: 'geometry', enabled: true, intensity: 90, blendMode: 'normal', params: { effect: 'extreme-vertical-stretch', strength: 54 } },
      { id: 'lj-3', name: 'Deep Violet', kind: 'experimental-colour', enabled: true, intensity: 88, blendMode: 'normal', params: { paletteId: 'deep-violet' } },
      { id: 'lj-4', name: 'Uneven Blur', kind: 'blur-smear', enabled: true, intensity: 58, blendMode: 'normal', params: { mode: 'uneven-blur', radius: 42, offset: 36 } },
    ],
  },
];

export const LAYER_KIND_TEMPLATES: Array<{ kind: EffectLayer['kind']; label: string; defaultLayer: () => EffectLayer }> = [
  {
    kind: 'geometry',
    label: 'Geometry Distortion',
    defaultLayer: () => ({
      id: `layer-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: 'Vertical Stretch',
      kind: 'geometry',
      enabled: true,
      intensity: 85,
      blendMode: 'normal',
      params: { effect: 'vertical-stretch', strength: 52 },
    }),
  },
  {
    kind: 'blur-smear',
    label: 'Blur & Smear',
    defaultLayer: () => ({
      id: `layer-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: 'Soft Diffusion',
      kind: 'blur-smear',
      enabled: true,
      intensity: 60,
      blendMode: 'normal',
      params: { mode: 'soft-diffusion', radius: 36, direction: 0, offset: 28 },
    }),
  },
  {
    kind: 'experimental-colour',
    label: 'Experimental Colour',
    defaultLayer: () => ({
      id: `layer-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: 'Muted Purple',
      kind: 'experimental-colour',
      enabled: true,
      intensity: 80,
      blendMode: 'normal',
      params: { paletteId: 'muted-purple' },
    }),
  },
  {
    kind: 'flash',
    label: 'Camera Flash',
    defaultLayer: () => ({
      id: `layer-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: 'Direct Flash',
      kind: 'flash',
      enabled: true,
      intensity: 65,
      blendMode: 'screen',
      params: { strength: 58, hotspot: 48, warmth: 12, backgroundDarkness: 18 },
    }),
  },
  {
    kind: 'degradation',
    label: 'Digital Degradation',
    defaultLayer: () => ({
      id: `layer-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: 'JPEG Compression',
      kind: 'degradation',
      enabled: true,
      intensity: 70,
      blendMode: 'normal',
      params: { jpegDegradation: 54, chromaSubsampling: 42, chromaBleed: 26, channelMisalignment: 0 },
    }),
  },
  {
    kind: 'optics',
    label: 'Optics & Haze',
    defaultLayer: () => ({
      id: `layer-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: 'Purple Haze Bloom',
      kind: 'optics',
      enabled: true,
      intensity: 72,
      blendMode: 'screen',
      params: { bloom: 46, halation: 24, lensHaze: 28, lightLeak: 28, lightLeakColor: 'purple' },
    }),
  },
  {
    kind: 'texture',
    label: 'Sensor Grain',
    defaultLayer: () => ({
      id: `layer-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: 'CCD Digital Grain',
      kind: 'texture',
      enabled: true,
      intensity: 62,
      blendMode: 'normal',
      params: { grainAmount: 38, colorNoise: 28, grainSize: 1.4, lowLightBoost: 45 },
    }),
  },
];
