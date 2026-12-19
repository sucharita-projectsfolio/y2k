import type { TextureAdjustments } from '../editor/types';
import { clampByte } from './colorProcessing';

export function hashNoise(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

export function applySensorEffects(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  texture: TextureAdjustments,
  enabled: boolean,
  seed = 2004
): void {
  if (!enabled) return;

  const grain = texture.grainAmount / 100;
  const gSize = Math.max(1, Math.min(4, Math.round(texture.grainSize)));
  const cNoise = texture.colorNoise / 100;
  const lowLight = texture.lowLightBoost / 100;
  const smear = texture.verticalSmear / 100;
  const deadPx = texture.deadPixels / 100;

  if (grain > 0.005 || cNoise > 0.005) {
    const lAmp = grain * 58;
    const cAmp = cNoise * 54;

    for (let y = 0; y < height; y++) {
      const gy = (y / gSize) | 0;
      for (let x = 0; x < width; x++) {
        const gx = (x / gSize) | 0;
        const i = (y * width + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const lumN = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const weight = 0.55 + lowLight * Math.pow(1 - lumN, 1.65) * 1.45 - Math.pow(lumN, 3) * 0.35;
        const nL = (hashNoise(gx, gy, seed) + hashNoise(gx + 17, gy + 31, seed + 3) - 1) * lAmp * weight;

        let nR = 0;
        let nG = 0;
        let nB = 0;
        if (cAmp > 0.1) {
          const cgx = (x / Math.max(1, gSize)) | 0;
          const cgy = (y / Math.max(1, gSize)) | 0;
          nR = (hashNoise(cgx, cgy, seed + 11) - 0.5) * cAmp * weight;
          nG = (hashNoise(cgx, cgy, seed + 23) - 0.5) * cAmp * weight * 0.65;
          nB = (hashNoise(cgx, cgy, seed + 37) - 0.5) * cAmp * weight * 1.15;
        }

        data[i] = clampByte(r + nL + nR);
        data[i + 1] = clampByte(g + nL + nG);
        data[i + 2] = clampByte(b + nL + nB);
      }
    }
  }

  if (smear > 0.01) {
    const colPeak = new Float32Array(width);
    for (let x = 0; x < width; x++) {
      let peak = 0;
      for (let y = 0; y < height; y += 2) {
        const i = (y * width + x) * 4;
        const l = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        if (l > 0.88 && l > peak) peak = l;
      }
      colPeak[x] = peak;
    }

    for (let x = 0; x < width; x++) {
      const p = colPeak[x];
      if (p <= 0.88) continue;
      const intensity = ((p - 0.88) / 0.12) * smear * 105;
      const rBoost = intensity * 1.05;
      const gBoost = intensity * 0.92;
      const bBoost = intensity * 1.18;
      for (let y = 0; y < height; y++) {
        const i = (y * width + x) * 4;
        data[i] = clampByte(data[i] + rBoost);
        data[i + 1] = clampByte(data[i + 1] + gBoost);
        data[i + 2] = clampByte(data[i + 2] + bBoost);
      }
    }
  }

  if (deadPx > 0.01) {
    const count = Math.min(280, Math.round(deadPx * (width * height) * 0.00028));
    for (let k = 0; k < count; k++) {
      const px = Math.floor(hashNoise(k, 1, seed + 99) * width);
      const py = Math.floor(hashNoise(k, 2, seed + 101) * height);
      const kind = hashNoise(k, 3, seed + 103);
      const i = (py * width + px) * 4;
      if (kind < 0.35) {
        data[i] = 240; data[i + 1] = 40; data[i + 2] = 220;
      } else if (kind < 0.65) {
        data[i] = 60; data[i + 1] = 245; data[i + 2] = 255;
      } else {
        data[i] = 8; data[i + 1] = 10; data[i + 2] = 12;
      }
    }
  }
}
