import type { FlashAdjustments } from '../editor/types';
import { clamp01, clampByte } from './colorProcessing';

export function applyFlashSimulation(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  flash: FlashAdjustments,
  enabled: boolean
): void {
  if (!enabled) return;
  const active =
    flash.strength > 0.5 ||
    flash.hotspot > 0.5 ||
    flash.backgroundDarkness > 0.5 ||
    flash.skinOverexposure > 0.5 ||
    flash.hardShadow > 0.5 ||
    flash.redEye > 0.5 ||
    flash.ghosting > 0.5;
  if (!active) return;

  const strength = flash.strength / 100;
  const hotspot = flash.hotspot / 100;
  const falloffExp = 1.2 + (flash.falloff / 100) * 3.0;
  const warmth = flash.warmth / 100;
  const bgDark = flash.backgroundDarkness / 100;
  const hardShadow = flash.hardShadow / 100;
  const skinOver = flash.skinOverexposure / 100;
  const redEye = flash.redEye / 100;
  const ghost = flash.ghosting / 100;

  const fR = 1 + warmth * 0.24 - Math.max(0, -warmth) * 0.14;
  const fG = 1 + warmth * 0.05 + Math.max(0, -warmth) * 0.04;
  const fB = 1 - warmth * 0.22 + Math.max(0, -warmth) * 0.24;

  const cx = flash.centerX * width;
  const cy = flash.centerY * height;
  const maxDim = Math.max(width, height);
  const invMax = maxDim > 0 ? 1 / (maxDim * 0.62) : 0;

  const ghostBuf = ghost > 0.01 ? new Uint8ClampedArray(data) : null;
  const ghostDx = Math.round(width * 0.028);
  const ghostDy = Math.round(height * 0.014);

  for (let y = 0; y < height; y++) {
    const dy = (y - cy) * invMax;
    const ny = y / Math.max(1, height - 1);
    for (let x = 0; x < width; x++) {
      const dx = (x - cx) * invMax;
      const dist2 = dx * dx + dy * dy;
      const dist = Math.sqrt(dist2);
      const nx = x / Math.max(1, width - 1);

      const i = (y * width + x) * 4;
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      const falloff = Math.pow(clamp01(1 - dist * 0.72), falloffExp);
      const hotspotMask = Math.exp(-dist2 * 5.2);

      if (bgDark > 0.001) {
        const outer = clamp01((dist - 0.35) / 0.95);
        const dim = 1 - bgDark * 0.68 * outer * outer;
        r *= dim;
        g *= dim;
        b *= dim;
      }

      if (strength > 0.001 || hotspot > 0.001) {
        const boost = 1 + strength * 0.62 * falloff + hotspot * 0.45 * hotspotMask;
        const add = strength * 26 * falloff + hotspot * 48 * hotspotMask;
        r = r * boost * (1 - 0.25 * strength + 0.25 * strength * fR) + add * fR;
        g = g * boost * (1 - 0.25 * strength + 0.25 * strength * fG) + add * fG;
        b = b * boost * (1 - 0.25 * strength + 0.25 * strength * fB) + add * fB;
      }

      if (hardShadow > 0.001) {
        const edgeX = clamp01((nx - 0.56) * 2.4);
        const edgeY = clamp01((ny - 0.52) * 2.1);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const shadowZone = Math.max(edgeX * 0.55, edgeY * 0.45) * (1 - lum * 0.65);
        const cut = 1 - hardShadow * 0.42 * shadowZone;
        r *= cut;
        g *= cut;
        b *= cut * (1 + hardShadow * 0.06);
      }

      if (skinOver > 0.001) {
        const isWarmTone = r > g * 1.02 && r > b * 1.06;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (isWarmTone && lum > 0.36 && lum < 0.94) {
          const push = skinOver * falloff * (lum - 0.36) * 95;
          r += push * 1.08;
          g += push * 1.02;
          b += push * 0.96;
        }
      }

      if (redEye > 0.001 && ny > 0.22 && ny < 0.58 && nx > 0.3 && nx < 0.7) {
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        if (maxC < 105 && maxC > 18 && maxC - minC < 32) {
          const centerProb = Math.exp(-((nx - 0.44) ** 2 + (ny - 0.38) ** 2) * 240) +
                             Math.exp(-((nx - 0.56) ** 2 + (ny - 0.38) ** 2) * 240);
          if (centerProb > 0.25) {
            r += redEye * centerProb * 135;
            g *= 1 - redEye * centerProb * 0.45;
            b *= 1 - redEye * centerProb * 0.45;
          }
        }
      }

      if (ghostBuf) {
        const gx = x - ghostDx;
        const gy = y - ghostDy;
        if (gx >= 0 && gx < width && gy >= 0 && gy < height) {
          const gi = (gy * width + gx) * 4;
          const gl = (0.299 * ghostBuf[gi] + 0.587 * ghostBuf[gi + 1] + 0.114 * ghostBuf[gi + 2]) / 255;
          if (gl > 0.58) {
            const gAmt = ghost * (gl - 0.58) * 1.25;
            r += ghostBuf[gi] * gAmt * 0.95;
            g += ghostBuf[gi + 1] * gAmt * 1.02;
            b += ghostBuf[gi + 2] * gAmt * 1.1;
          }
        }
      }

      data[i] = clampByte(r);
      data[i + 1] = clampByte(g);
      data[i + 2] = clampByte(b);
    }
  }
}
