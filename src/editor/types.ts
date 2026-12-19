export type PresetCategoryId =
  | 'early-pocket-phone'
  | 'ccd-flash-camera'
  | 'cyber-blue'
  | 'purple-myspace-emo'
  | 'tumblr-nostalgia'
  | 'old-webcam-messenger'
  | 'early-internet-compression'
  | 'dreamy-camera-optics'
  | 'disposable-early-film'
  | 'date-stamp-album'
  | 'pixel-digital-display'
  | 'experimental-artefacts'
  | 'old-internet-manipulation'
  | 'purikura-mirror-booth'
  | 'nightclub-flash-raw'
  | 'corrupt-vhs-signal'
  | 'dreamcore-weirdcore';

export type SamplingMode = 'nearest' | 'bilinear' | 'bicubic';

export type DateStampPosition =
  | 'bottom-right'
  | 'bottom-left'
  | 'top-right'
  | 'top-left';

export type DateStampColor = 'orange' | 'amber' | 'yellow' | 'white' | 'black' | 'cyan';

export type CameraFrameStyle = 'none' | 'lcd' | 'mini-print' | 'contact-sheet' | 'scrapbook';

export type LightLeakColor = 'purple' | 'blue' | 'amber' | 'magenta' | 'cyan';

export type GeometryEffectMode =
  | 'none'
  | 'vertical-stretch'
  | 'extreme-vertical-stretch'
  | 'horizontal-stretch'
  | 'horizontal-squeeze'
  | 'portrait-elongation'
  | 'face-length-illusion'
  | 'double-portrait'
  | 'triple-portrait'
  | 'four-panel-mirror'
  | 'offset-duplication'
  | 'vertical-mirror-repeat'
  | 'horizontal-mirror-repeat'
  | 'split-screen'
  | 'asymmetric-stretch'
  | 'diagonal-skew'
  | 'perspective-pull'
  | 'wave-distortion'
  | 'pixel-displacement'
  | 'barrel-distortion'
  | 'pinch-expand';

export type MirrorMode = 'none' | 'horizontal' | 'vertical' | 'quad' | 'alternate';

export type BlurSmearMode =
  | 'none'
  | 'vertical-motion'
  | 'horizontal-motion'
  | 'diagonal-motion'
  | 'directional-smear'
  | 'digital-ghost'
  | 'double-ghost'
  | 'rgb-ghost-trails'
  | 'soft-diffusion'
  | 'gaussian-blur'
  | 'lens-defocus'
  | 'zoom-blur'
  | 'radial-blur'
  | 'pixel-smear'
  | 'channel-separation'
  | 'motion-echo'
  | 'soft-bloom'
  | 'dreamy-haze'
  | 'uneven-blur'
  | 'edge-softness'
  | 'repeated-exposure';

export type LayerBlendMode =
  | 'normal'
  | 'screen'
  | 'multiply'
  | 'overlay'
  | 'soft-light'
  | 'lighten';

export type EffectLayerKind =
  | 'geometry'
  | 'blur-smear'
  | 'experimental-colour'
  | 'flash'
  | 'degradation'
  | 'optics'
  | 'texture';

export interface EffectLayer {
  id: string;
  name: string;
  kind: EffectLayerKind;
  enabled: boolean;
  intensity: number; // 0..100
  blendMode: LayerBlendMode;
  params: Record<string, string | number | boolean>;
}

export interface GeometryAdjustments {
  effect: GeometryEffectMode;
  scaleX: number; // 0.35..2.5
  scaleY: number; // 0.35..2.5
  centerX: number; // 0..1
  centerY: number; // 0..1
  strength: number; // 0..100
  offsetX: number; // -100..100 (%)
  offsetY: number; // -100..100 (%)
  repeatCount: number; // 1..4
  panelSpacing: number; // 0..40 px equivalent ratio
  mirrorMode: MirrorMode;
  angle: number; // -45..45 deg
  skewX: number; // -45..45 deg
  skewY: number; // -45..45 deg
  perspective: number; // -100..100
  cropMargin: number; // 0..40 %
  regionEnabled: boolean;
  regionTop: number; // 0..1
  regionBottom: number; // 0..1
  regionLeft: number; // 0..1
  regionRight: number; // 0..1
  resizeCanvas: boolean;
  intensity: number; // 0..100
}

export interface BlurSmearAdjustments {
  mode: BlurSmearMode;
  intensity: number; // 0..100
  radius: number; // 0..100
  direction: number; // 0..360 deg
  offset: number; // 0..100
  blend: number; // 0..100
}

export interface CurvePoint {
  x: number;
  y: number;
}

export interface BasicAdjustments {
  exposure: number;
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  tint: number;
  highlights: number;
  shadows: number;
  blacks: number;
  whites: number;
  fade: number;
  dynamicRangeCompress: number;
  highlightClip: number;
  shadowCrush: number;
  unevenExposure: number;
}

export interface ColourAdjustments {
  redChannel: number;
  greenChannel: number;
  blueChannel: number;
  shadowTintR: number;
  shadowTintG: number;
  shadowTintB: number;
  highlightTintR: number;
  highlightTintG: number;
  highlightTintB: number;
  colorDepthBits: number;
  greenMagentaCast: number;
  cyanShadowCast: number;
  purpleHighlightCast: number;
  curveMaster: CurvePoint[];
}

export interface FlashAdjustments {
  strength: number;
  hotspot: number;
  falloff: number;
  warmth: number;
  backgroundDarkness: number;
  hardShadow: number;
  skinOverexposure: number;
  redEye: number;
  ghosting: number;
  centerX: number;
  centerY: number;
}

export interface TextureAdjustments {
  grainAmount: number;
  grainSize: number;
  colorNoise: number;
  lowLightBoost: number;
  verticalSmear: number;
  deadPixels: number;
  sharpness: number;
  softness: number;
  blur: number;
  pixelSize: number;
  virtualResolution: number;
  samplingMode: SamplingMode;
}

export interface OpticsAdjustments {
  bloom: number;
  halation: number;
  vignette: number;
  chromaticAberration: number;
  rgbShift: number;
  lensHaze: number;
  lensFog: number;
  lensDistortion: number;
  motionBlur: number;
  shutterShake: number;
  edgeRinging: number;
  lightLeak: number;
  lightLeakColor: LightLeakColor;
}

export interface DigitalAdjustments {
  jpegDegradation: number;
  compressionPasses: number;
  chromaSubsampling: number;
  chromaBleed: number;
  posterize: number;
  colorBanding: number;
  dithering: number;
  pixelStretch: number;
  horizontalDisplacement?: number;
  verticalDisplacement?: number;
  channelMisalignment?: number;
  unevenCompression?: number;
  scanlines: number;
  interlacing: number;
  crtMask: number;
  ghosting: number;
  tapeTracking: number;
  lcdGhosting: number;
  brokenJpeg: number;
}

export interface OverlaySettings {
  dateStampEnabled: boolean;
  dateStampText: string;
  dateStampPosition: DateStampPosition;
  dateStampColor: DateStampColor;
  dateStampSize: number;
  frameStyle: CameraFrameStyle;
  dust: number;
  scratches: number;
  hairArtifacts: number;
}

export interface EffectToggles {
  basic: boolean;
  colour: boolean;
  flash: boolean;
  texture: boolean;
  optics: boolean;
  digital: boolean;
  overlays: boolean;
  geometry: boolean;
  blurSmear: boolean;
  layers: boolean;
}

export interface CameraSettings {
  basic: BasicAdjustments;
  colour: ColourAdjustments;
  flash: FlashAdjustments;
  texture: TextureAdjustments;
  optics: OpticsAdjustments;
  digital: DigitalAdjustments;
  overlays: OverlaySettings;
  geometry: GeometryAdjustments;
  blurSmear: BlurSmearAdjustments;
  layers: EffectLayer[];
  toggles: EffectToggles;
}

export interface TransformState {
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  crop: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
}

export interface PresetCategoryMeta {
  id: PresetCategoryId;
  code: string;
  name: string;
  era: string;
  description: string;
  accent: string;
}

export interface PresetDefinition {
  id: string;
  index: number;
  name: string;
  category: PresetCategoryId;
  description: string;
  defaultIntensity: number;
  pipelineTags: string[];
  settings: PartialCameraSettings;
  swatch: {
    primary: string;
    secondary: string;
    accent: string;
  };
}

export type PartialCameraSettings = {
  basic?: Partial<BasicAdjustments>;
  colour?: Partial<ColourAdjustments>;
  flash?: Partial<FlashAdjustments>;
  texture?: Partial<TextureAdjustments>;
  optics?: Partial<OpticsAdjustments>;
  digital?: Partial<DigitalAdjustments>;
  overlays?: Partial<OverlaySettings>;
  geometry?: Partial<GeometryAdjustments>;
  blurSmear?: Partial<BlurSmearAdjustments>;
  layers?: EffectLayer[];
};

export interface SavedRecipe {
  id: string;
  name: string;
  createdAt: number;
  basePresetId: string | null;
  intensity: number;
  settings: CameraSettings;
}

export interface RecentEdit {
  id: string;
  presetId: string;
  presetName: string;
  timestamp: number;
  imageLabel: string;
}

export interface HDRescueSettings {
  scale: 2 | 4;
  denoise: number;
  sharpen: number;
  clarity: number;
  detailBoost: number;
  blurReduction: number;
}

export type ExportFormat = 'image/jpeg' | 'image/png' | 'image/webp';
export type ExportScaleMode = 'original' | '2x' | '4x' | 'custom';

export interface ExportOptions {
  format: ExportFormat;
  scaleMode: ExportScaleMode;
  customWidth: number;
  customHeight: number;
  lockAspect: boolean;
  quality: number;
  transparentBackground: boolean;
  filename: string;
}

export const DEFAULT_CURVE: CurvePoint[] = [
  { x: 0, y: 0 },
  { x: 0.25, y: 0.25 },
  { x: 0.5, y: 0.5 },
  { x: 0.75, y: 0.75 },
  { x: 1, y: 1 },
];

export const DEFAULT_TRANSFORM: TransformState = {
  rotation: 0,
  flipH: false,
  flipV: false,
  crop: { x: 0, y: 0, w: 1, h: 1 },
};

export const DEFAULT_GEOMETRY: GeometryAdjustments = {
  effect: 'none',
  scaleX: 1,
  scaleY: 1,
  centerX: 0.5,
  centerY: 0.45,
  strength: 0,
  offsetX: 0,
  offsetY: 0,
  repeatCount: 1,
  panelSpacing: 0,
  mirrorMode: 'none',
  angle: 0,
  skewX: 0,
  skewY: 0,
  perspective: 0,
  cropMargin: 0,
  regionEnabled: false,
  regionTop: 0.12,
  regionBottom: 0.88,
  regionLeft: 0.15,
  regionRight: 0.85,
  resizeCanvas: true,
  intensity: 100,
};

export const DEFAULT_BLUR_SMEAR: BlurSmearAdjustments = {
  mode: 'none',
  intensity: 0,
  radius: 36,
  direction: 0,
  offset: 28,
  blend: 80,
};

export function createDefaultSettings(): CameraSettings {
  return {
    basic: {
      exposure: 0,
      brightness: 0,
      contrast: 0,
      saturation: 0,
      temperature: 0,
      tint: 0,
      highlights: 0,
      shadows: 0,
      blacks: 0,
      whites: 0,
      fade: 0,
      dynamicRangeCompress: 0,
      highlightClip: 0,
      shadowCrush: 0,
      unevenExposure: 0,
    },
    colour: {
      redChannel: 0,
      greenChannel: 0,
      blueChannel: 0,
      shadowTintR: 0,
      shadowTintG: 0,
      shadowTintB: 0,
      highlightTintR: 0,
      highlightTintG: 0,
      highlightTintB: 0,
      colorDepthBits: 8,
      greenMagentaCast: 0,
      cyanShadowCast: 0,
      purpleHighlightCast: 0,
      curveMaster: DEFAULT_CURVE.map((p) => ({ ...p })),
    },
    flash: {
      strength: 0,
      hotspot: 0,
      falloff: 50,
      warmth: 0,
      backgroundDarkness: 0,
      hardShadow: 0,
      skinOverexposure: 0,
      redEye: 0,
      ghosting: 0,
      centerX: 0.5,
      centerY: 0.42,
    },
    texture: {
      grainAmount: 0,
      grainSize: 1,
      colorNoise: 0,
      lowLightBoost: 20,
      verticalSmear: 0,
      deadPixels: 0,
      sharpness: 0,
      softness: 0,
      blur: 0,
      pixelSize: 1,
      virtualResolution: 0,
      samplingMode: 'bilinear',
    },
    optics: {
      bloom: 0,
      halation: 0,
      vignette: 0,
      chromaticAberration: 0,
      rgbShift: 0,
      lensHaze: 0,
      lensFog: 0,
      lensDistortion: 0,
      motionBlur: 0,
      shutterShake: 0,
      edgeRinging: 0,
      lightLeak: 0,
      lightLeakColor: 'purple',
    },
    digital: {
      jpegDegradation: 0,
      compressionPasses: 1,
      chromaSubsampling: 0,
      chromaBleed: 0,
      posterize: 0,
      colorBanding: 0,
      dithering: 0,
      pixelStretch: 0,
      horizontalDisplacement: 0,
      verticalDisplacement: 0,
      channelMisalignment: 0,
      unevenCompression: 0,
      scanlines: 0,
      interlacing: 0,
      crtMask: 0,
      ghosting: 0,
      tapeTracking: 0,
      lcdGhosting: 0,
      brokenJpeg: 0,
    },
    overlays: {
      dateStampEnabled: false,
      dateStampText: "'04 08 17",
      dateStampPosition: 'bottom-right',
      dateStampColor: 'orange',
      dateStampSize: 100,
      frameStyle: 'none',
      dust: 0,
      scratches: 0,
      hairArtifacts: 0,
    },
    geometry: { ...DEFAULT_GEOMETRY },
    blurSmear: { ...DEFAULT_BLUR_SMEAR },
    layers: [],
    toggles: {
      basic: true,
      colour: true,
      flash: true,
      texture: true,
      optics: true,
      digital: true,
      overlays: true,
      geometry: true,
      blurSmear: true,
      layers: true,
    },
  };
}

export function mergePresetSettings(
  preset: PartialCameraSettings,
  base: CameraSettings = createDefaultSettings()
): CameraSettings {
  return {
    basic: { ...base.basic, ...(preset.basic || {}) },
    colour: {
      ...base.colour,
      ...(preset.colour || {}),
      curveMaster: preset.colour?.curveMaster
        ? preset.colour.curveMaster.map((p) => ({ ...p }))
        : base.colour.curveMaster.map((p) => ({ ...p })),
    },
    flash: { ...base.flash, ...(preset.flash || {}) },
    texture: { ...base.texture, ...(preset.texture || {}) },
    optics: { ...base.optics, ...(preset.optics || {}) },
    digital: { ...base.digital, ...(preset.digital || {}) },
    overlays: { ...base.overlays, ...(preset.overlays || {}) },
    geometry: { ...DEFAULT_GEOMETRY, ...base.geometry, ...(preset.geometry || {}) },
    blurSmear: { ...DEFAULT_BLUR_SMEAR, ...base.blurSmear, ...(preset.blurSmear || {}) },
    layers: preset.layers
      ? preset.layers.map((l) => ({ ...l, params: { ...l.params } }))
      : (base.layers || []).map((l) => ({ ...l, params: { ...l.params } })),
    toggles: { ...createDefaultSettings().toggles, ...base.toggles },
  };
}

export function cloneSettings(s: CameraSettings): CameraSettings {
  const defaults = createDefaultSettings();
  return {
    basic: { ...s.basic },
    colour: {
      ...s.colour,
      curveMaster: s.colour.curveMaster.map((p) => ({ ...p })),
    },
    flash: { ...s.flash },
    texture: { ...s.texture },
    optics: { ...s.optics },
    digital: { ...defaults.digital, ...s.digital },
    overlays: { ...s.overlays },
    geometry: { ...DEFAULT_GEOMETRY, ...(s.geometry || {}) },
    blurSmear: { ...DEFAULT_BLUR_SMEAR, ...(s.blurSmear || {}) },
    layers: (s.layers || []).map((l) => ({ ...l, params: { ...l.params } })),
    toggles: { ...defaults.toggles, ...s.toggles },
  };
}
