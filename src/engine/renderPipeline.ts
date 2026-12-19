import type { CameraSettings, TransformState } from '../editor/types';
import { applyBlurSmearEffects } from './blurSmearEffects';
import { applyColorProcessing } from './colorProcessing';
import { applyCompressionAndDigitalEffects } from './compressionEffects';
import { applyFlashSimulation } from './flashSimulation';
import { applyGeometryEffects, isGeometryActive } from './geometryEffects';
import { applyEffectLayerStack } from './layerStack';
import { applyOpticalEffects } from './opticalEffects';
import { applyDigitalDisplayEffects, applyResolutionSimulation } from './pixelEffects';
import { applySensorEffects } from './sensorEffects';
import { applyDisplayTextureEffects, drawOverlaysOnCanvas } from './textureEffects';

export interface PipelineOptions {
  intensity?: number;
  seed?: number;
  skipOverlays?: boolean;
}

export interface PipelineResult {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Extended pipeline that supports real canvas-resizing geometry distortions
 * (vertical elongation, horizontal stretch, multi-panel repeats) and stacked layers.
 */
export function processPixelBufferWithGeometry(
  sourceData: Uint8ClampedArray,
  width: number,
  height: number,
  settings: CameraSettings,
  options: PipelineOptions = {}
): PipelineResult {
  const intensity = Math.max(0, Math.min(100, options.intensity ?? 100)) / 100;
  const seed = options.seed ?? 2004;

  if (intensity <= 0.001) {
    return { data: new Uint8ClampedArray(sourceData), width, height };
  }

  const { toggles } = settings;

  // Step 1: Real geometric distortion / elongation / duplication
  const geoActive = Boolean(toggles.geometry && isGeometryActive(settings.geometry));
  const geoResult = geoActive
    ? applyGeometryEffects(sourceData, width, height, settings.geometry, true)
    : { data: new Uint8ClampedArray(sourceData), width, height };

  let working = geoResult.data;
  let outW = geoResult.width;
  let outH = geoResult.height;

  // Keep a post-geometry baseline if dimensions changed so intensity slider still blends smoothly
  const blendBase =
    outW !== width || outH !== height ? new Uint8ClampedArray(working) : sourceData;

  // Step 2: Camera simulation pipeline
  applyResolutionSimulation(working, outW, outH, settings.texture, settings.digital, toggles.texture, toggles.digital);
  applyFlashSimulation(working, outW, outH, settings.flash, toggles.flash);
  applyColorProcessing(working, outW, outH, settings.basic, settings.colour, toggles.basic, toggles.colour);
  applyBlurSmearEffects(working, outW, outH, settings.blurSmear, toggles.blurSmear);
  applyOpticalEffects(working, outW, outH, settings.optics, settings.texture, toggles.optics, toggles.texture);
  applySensorEffects(working, outW, outH, settings.texture, toggles.texture, seed);
  applyDigitalDisplayEffects(working, outW, outH, settings.digital, toggles.digital);
  applyCompressionAndDigitalEffects(working, outW, outH, settings.digital, toggles.digital, seed + 7);
  applyDisplayTextureEffects(working, outW, outH, settings.digital, toggles.digital);

  // Step 3: Non-destructive Combination Effect Layer Stack
  if (toggles.layers && settings.layers && settings.layers.length > 0) {
    const layered = applyEffectLayerStack(working, outW, outH, settings.layers, true, seed + 19);
    working = layered.data;
    outW = layered.width;
    outH = layered.height;
  }

  // Blend intensity if output dims match blendBase
  if (intensity < 0.999 && working.length === blendBase.length) {
    const inv = 1 - intensity;
    for (let i = 0; i < working.length; i += 4) {
      working[i] = blendBase[i] * inv + working[i] * intensity;
      working[i + 1] = blendBase[i + 1] * inv + working[i + 1] * intensity;
      working[i + 2] = blendBase[i + 2] * inv + working[i + 2] * intensity;
      working[i + 3] = blendBase[i + 3];
    }
  }

  return { data: working, width: outW, height: outH };
}

/**
 * Backwards-compatible fixed-size buffer helper for thumbnails and unit tests.
 */
export function processPixelBuffer(
  sourceData: Uint8ClampedArray,
  width: number,
  height: number,
  settings: CameraSettings,
  options: PipelineOptions = {}
): Uint8ClampedArray {
  const res = processPixelBufferWithGeometry(sourceData, width, height, settings, options);
  if (res.width === width && res.height === height) return res.data;

  // Resample back into original dimensions for callers expecting fixed-length buffer
  const dst = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(res.height - 1, Math.round((y / Math.max(1, height - 1)) * (res.height - 1)));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(res.width - 1, Math.round((x / Math.max(1, width - 1)) * (res.width - 1)));
      const si = (sy * res.width + sx) * 4;
      const di = (y * width + x) * 4;
      dst[di] = res.data[si];
      dst[di + 1] = res.data[si + 1];
      dst[di + 2] = res.data[si + 2];
      dst[di + 3] = res.data[si + 3];
    }
  }
  return dst;
}

export function detectWebGL2Support(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

export function drawTransformedSource(
  source: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  srcWidth: number,
  srcHeight: number,
  transform: TransformState,
  targetMaxDim?: number
): HTMLCanvasElement {
  const { rotation, flipH, flipV, crop } = transform;
  const rot90 = rotation === 90 || rotation === 270;
  const rotatedW = rot90 ? srcHeight : srcWidth;
  const rotatedH = rot90 ? srcWidth : srcHeight;

  const cropX = Math.max(0, Math.min(0.9, crop.x)) * rotatedW;
  const cropY = Math.max(0, Math.min(0.9, crop.y)) * rotatedH;
  const cropW = Math.max(16, Math.min(rotatedW - cropX, crop.w * rotatedW));
  const cropH = Math.max(16, Math.min(rotatedH - cropY, crop.h * rotatedH));

  let outW = Math.round(cropW);
  let outH = Math.round(cropH);
  if (targetMaxDim && Math.max(outW, outH) > targetMaxDim) {
    const s = targetMaxDim / Math.max(outW, outH);
    outW = Math.max(1, Math.round(outW * s));
    outH = Math.max(1, Math.round(outH * s));
  }

  const temp = document.createElement('canvas');
  temp.width = rotatedW;
  temp.height = rotatedH;
  const tctx = temp.getContext('2d')!;
  tctx.translate(rotatedW / 2, rotatedH / 2);
  tctx.rotate((rotation * Math.PI) / 180);
  tctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  tctx.drawImage(source, -srcWidth / 2, -srcHeight / 2, srcWidth, srcHeight);

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(temp, cropX, cropY, cropW, cropH, 0, 0, outW, outH);
  temp.width = 0; temp.height = 0;
  return out;
}

export function renderCanvasWithOverlays(
  targetCanvas: HTMLCanvasElement,
  processedData: Uint8ClampedArray,
  width: number,
  height: number,
  settings: CameraSettings,
  seed = 2004
): void {
  if (targetCanvas.width !== width) targetCanvas.width = width;
  if (targetCanvas.height !== height) targetCanvas.height = height;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(processedData), width, height), 0, 0);
  drawOverlaysOnCanvas(ctx, width, height, settings.overlays, settings.toggles.overlays, seed);
}
