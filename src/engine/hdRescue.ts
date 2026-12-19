import type { HDRescueSettings } from '../editor/types';
import { clampByte } from './colorProcessing';
import { fastBoxBlur } from './opticalEffects';

function lanczosKernel(x: number, a = 3): number {
  if (x === 0) return 1;
  if (Math.abs(x) >= a) return 0;
  const px = Math.PI * x;
  return (a * Math.sin(px) * Math.sin(px / a)) / (px * px);
}

export function runHDRescue(
  srcData: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  settings: HDRescueSettings,
  maxOutputDim = 2560
): { data: Uint8ClampedArray; width: number; height: number; clamped: boolean } {
  let dstW = Math.round(srcW * settings.scale);
  let dstH = Math.round(srcH * settings.scale);
  let clamped = false;
  if (Math.max(dstW, dstH) > maxOutputDim) {
    const ratio = maxOutputDim / Math.max(dstW, dstH);
    dstW = Math.max(1, Math.round(dstW * ratio));
    dstH = Math.max(1, Math.round(dstH * ratio));
    clamped = true;
  }

  let working = new Uint8ClampedArray(srcData);
  const denoise = settings.denoise / 100;
  if (denoise > 0.01) {
    const out = new Uint8ClampedArray(working.length);
    const sigma = 14 + denoise * 38;
    const inv2s2 = 1 / (2 * sigma * sigma);
    for (let y = 0; y < srcH; y++) {
      for (let x = 0; x < srcW; x++) {
        const ci = (y * srcW + x) * 4;
        const cr = working[ci], cg = working[ci + 1], cb = working[ci + 2];
        let sr = 0, sg = 0, sb = 0, sw = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const py = Math.max(0, Math.min(srcH - 1, y + dy));
          for (let dx = -1; dx <= 1; dx++) {
            const px = Math.max(0, Math.min(srcW - 1, x + dx));
            const pi = (py * srcW + px) * 4;
            const dr = working[pi] - cr, dg = working[pi + 1] - cg, db = working[pi + 2] - cb;
            const w = Math.exp(-(dr * dr + dg * dg + db * db) * inv2s2) * (dx === 0 && dy === 0 ? 1.5 : 1.0);
            sr += working[pi] * w; sg += working[pi + 1] * w; sb += working[pi + 2] * w; sw += w;
          }
        }
        const inv = 1 / sw;
        const mix = denoise * 0.72;
        out[ci] = clampByte(cr * (1 - mix) + sr * inv * mix);
        out[ci + 1] = clampByte(cg * (1 - mix) + sg * inv * mix);
        out[ci + 2] = clampByte(cb * (1 - mix) + sb * inv * mix);
        out[ci + 3] = working[ci + 3];
      }
    }
    working = out;
  }

  const horiz = new Float32Array(dstW * srcH * 4);
  const scaleX = srcW / dstW;
  const scaleY = srcH / dstH;
  const a = 3;

  for (let x = 0; x < dstW; x++) {
    const center = (x + 0.5) * scaleX - 0.5;
    const start = Math.floor(center - a + 1);
    const end = Math.floor(center + a);
    const weights: number[] = [];
    let wSum = 0;
    for (let sx = start; sx <= end; sx++) {
      const w = lanczosKernel(center - sx, a);
      weights.push(w); wSum += w;
    }
    const invW = wSum !== 0 ? 1 / wSum : 1;
    for (let y = 0; y < srcH; y++) {
      let r = 0, g = 0, b = 0, alpha = 0;
      for (let k = 0; k < weights.length; k++) {
        const px = Math.max(0, Math.min(srcW - 1, start + k));
        const si = (y * srcW + px) * 4;
        const w = weights[k] * invW;
        r += working[si] * w; g += working[si + 1] * w; b += working[si + 2] * w; alpha += working[si + 3] * w;
      }
      const hi = (y * dstW + x) * 4;
      horiz[hi] = r; horiz[hi + 1] = g; horiz[hi + 2] = b; horiz[hi + 3] = alpha;
    }
  }

  const upscaled = new Uint8ClampedArray(dstW * dstH * 4);
  for (let y = 0; y < dstH; y++) {
    const center = (y + 0.5) * scaleY - 0.5;
    const start = Math.floor(center - a + 1);
    const end = Math.floor(center + a);
    const weights: number[] = [];
    let wSum = 0;
    for (let sy = start; sy <= end; sy++) {
      const w = lanczosKernel(center - sy, a);
      weights.push(w); wSum += w;
    }
    const invW = wSum !== 0 ? 1 / wSum : 1;
    for (let x = 0; x < dstW; x++) {
      let r = 0, g = 0, b = 0, alpha = 0;
      for (let k = 0; k < weights.length; k++) {
        const py = Math.max(0, Math.min(srcH - 1, start + k));
        const hi = (py * dstW + x) * 4;
        const w = weights[k] * invW;
        r += horiz[hi] * w; g += horiz[hi + 1] * w; b += horiz[hi + 2] * w; alpha += horiz[hi + 3] * w;
      }
      const di = (y * dstW + x) * 4;
      upscaled[di] = clampByte(r); upscaled[di + 1] = clampByte(g); upscaled[di + 2] = clampByte(b); upscaled[di + 3] = clampByte(alpha);
    }
  }

  const sharpen = settings.sharpen / 100;
  const clarity = settings.clarity / 100;
  const detail = settings.detailBoost / 100;
  const deblur = settings.blurReduction / 100;

  if (sharpen > 0.01 || detail > 0.01 || deblur > 0.01) {
    const fineBlur = fastBoxBlur(upscaled, dstW, dstH, 1);
    const amt = sharpen * 0.65 + detail * 0.45 + deblur * 0.72;
    for (let i = 0; i < upscaled.length; i += 4) {
      const dr = upscaled[i] - fineBlur[i];
      const dg = upscaled[i + 1] - fineBlur[i + 1];
      const db = upscaled[i + 2] - fineBlur[i + 2];
      const mag = Math.abs(dr) + Math.abs(dg) + Math.abs(db);
      if (mag > 4) {
        const k = amt * (mag > 55 ? 0.68 : 1.0);
        upscaled[i] = clampByte(upscaled[i] + dr * k);
        upscaled[i + 1] = clampByte(upscaled[i + 1] + dg * k);
        upscaled[i + 2] = clampByte(upscaled[i + 2] + db * k);
      }
    }
  }

  if (clarity > 0.01) {
    const wideBlur = fastBoxBlur(upscaled, dstW, dstH, Math.max(4, Math.round(Math.min(dstW, dstH) * 0.012)));
    const amt = clarity * 0.42;
    for (let i = 0; i < upscaled.length; i += 4) {
      const lum = (0.299 * upscaled[i] + 0.587 * upscaled[i + 1] + 0.114 * upscaled[i + 2]) / 255;
      const k = amt * 4 * lum * (1 - lum);
      upscaled[i] = clampByte(upscaled[i] + (upscaled[i] - wideBlur[i]) * k);
      upscaled[i + 1] = clampByte(upscaled[i + 1] + (upscaled[i + 1] - wideBlur[i + 1]) * k);
      upscaled[i + 2] = clampByte(upscaled[i + 2] + (upscaled[i + 2] - wideBlur[i + 2]) * k);
    }
  }

  return { data: upscaled, width: dstW, height: dstH, clamped };
}
