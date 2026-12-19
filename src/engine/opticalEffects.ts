import type { LightLeakColor, OpticsAdjustments, TextureAdjustments } from '../editor/types';
import { clamp01, clampByte } from './colorProcessing';

export function fastBoxBlur(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
): Uint8ClampedArray {
  const r = Math.max(1, Math.min(24, Math.round(radius)));
  const temp = new Uint8ClampedArray(src.length);
  const dst = new Uint8ClampedArray(src.length);
  const inv = 1 / (r * 2 + 1);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sumR = 0, sumG = 0, sumB = 0;
    for (let k = -r; k <= r; k++) {
      const cx = Math.max(0, Math.min(width - 1, k));
      const idx = (row + cx) * 4;
      sumR += src[idx];
      sumG += src[idx + 1];
      sumB += src[idx + 2];
    }
    for (let x = 0; x < width; x++) {
      const o = (row + x) * 4;
      temp[o] = sumR * inv;
      temp[o + 1] = sumG * inv;
      temp[o + 2] = sumB * inv;
      temp[o + 3] = src[o + 3];
      const ri = (row + Math.max(0, Math.min(width - 1, x - r))) * 4;
      const ai = (row + Math.max(0, Math.min(width - 1, x + r + 1))) * 4;
      sumR += src[ai] - src[ri];
      sumG += src[ai + 1] - src[ri + 1];
      sumB += src[ai + 2] - src[ri + 2];
    }
  }

  for (let x = 0; x < width; x++) {
    let sumR = 0, sumG = 0, sumB = 0;
    for (let k = -r; k <= r; k++) {
      const cy = Math.max(0, Math.min(height - 1, k));
      const idx = (cy * width + x) * 4;
      sumR += temp[idx];
      sumG += temp[idx + 1];
      sumB += temp[idx + 2];
    }
    for (let y = 0; y < height; y++) {
      const o = (y * width + x) * 4;
      dst[o] = sumR * inv;
      dst[o + 1] = sumG * inv;
      dst[o + 2] = sumB * inv;
      dst[o + 3] = temp[o + 3];
      const ri = (Math.max(0, Math.min(height - 1, y - r)) * width + x) * 4;
      const ai = (Math.max(0, Math.min(height - 1, y + r + 1)) * width + x) * 4;
      sumR += temp[ai] - temp[ri];
      sumG += temp[ai + 1] - temp[ri + 1];
      sumB += temp[ai + 2] - temp[ri + 2];
    }
  }

  return dst;
}

const LEAK_RGB: Record<LightLeakColor, [number, number, number]> = {
  purple: [185, 86, 255],
  blue: [68, 162, 255],
  amber: [255, 148, 52],
  magenta: [255, 72, 184],
  cyan: [86, 232, 255],
};

export function applyOpticalEffects(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  optics: OpticsAdjustments,
  texture: TextureAdjustments,
  enableOptics: boolean,
  enableTexture: boolean
): void {
  const softness = enableTexture ? texture.softness / 100 : 0;
  const blur = enableTexture ? texture.blur / 100 : 0;
  const sharpen = enableTexture ? texture.sharpness / 100 : 0;

  if (softness > 0.01 || blur > 0.01) {
    const rad = Math.max(1, Math.round(softness * 3.5 + blur * 8.5));
    const blurred = fastBoxBlur(data, width, height, rad);
    const mix = Math.min(1, blur * 0.92 + softness * 0.56);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = clampByte(data[i] * (1 - mix) + blurred[i] * mix);
      data[i + 1] = clampByte(data[i + 1] * (1 - mix) + blurred[i + 1] * mix);
      data[i + 2] = clampByte(data[i + 2] * (1 - mix) + blurred[i + 2] * mix);
    }
  }

  const edgeRing = enableOptics ? optics.edgeRinging / 100 : 0;
  if (sharpen > 0.01 || edgeRing > 0.01) {
    const low = fastBoxBlur(data, width, height, edgeRing > 0.01 ? 2 : 1);
    const amt = sharpen * 1.15 + edgeRing * 1.45;
    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - low[i];
      const dg = data[i + 1] - low[i + 1];
      const db = data[i + 2] - low[i + 2];
      if (Math.abs(dr) + Math.abs(dg) + Math.abs(db) > (edgeRing > 0.01 ? 0 : 2.5)) {
        data[i] = clampByte(data[i] + dr * amt);
        data[i + 1] = clampByte(data[i + 1] + dg * amt);
        data[i + 2] = clampByte(data[i + 2] + db * amt);
      }
    }
  }

  if (!enableOptics) return;

  const mBlur = optics.motionBlur / 100;
  const shake = optics.shutterShake / 100;
  if (mBlur > 0.01 || shake > 0.01) {
    const src = new Uint8ClampedArray(data);
    const span = Math.max(1, Math.round((mBlur * 10 + shake * 6) * (width / 640)));
    const taps = 5;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sumR = 0, sumG = 0, sumB = 0;
        for (let t = 0; t < taps; t++) {
          const f = t / (taps - 1);
          const dx = Math.round((f - 0.5) * span * (mBlur > 0 ? 1.4 : 0.8));
          const dy = Math.round(shake > 0 ? Math.sin(f * Math.PI * 2) * span * 0.55 : 0);
          const sx = Math.max(0, Math.min(width - 1, x + dx));
          const sy = Math.max(0, Math.min(height - 1, y + dy));
          const si = (sy * width + sx) * 4;
          sumR += src[si];
          sumG += src[si + 1];
          sumB += src[si + 2];
        }
        const di = (y * width + x) * 4;
        const mix = Math.min(0.85, mBlur * 0.72 + shake * 0.65);
        data[di] = clampByte(src[di] * (1 - mix) + (sumR / taps) * mix);
        data[di + 1] = clampByte(src[di + 1] * (1 - mix) + (sumG / taps) * mix);
        data[di + 2] = clampByte(src[di + 2] * (1 - mix) + (sumB / taps) * mix);
      }
    }
  }

  const bloom = optics.bloom / 100;
  const halation = optics.halation / 100;
  if (bloom > 0.01 || halation > 0.01) {
    const bright = new Uint8ClampedArray(data.length);
    const thresh = 165 - bloom * 36;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum > thresh) {
        const k = clamp01((lum - thresh) / Math.max(1, 255 - thresh));
        bright[i] = r * k;
        bright[i + 1] = g * k;
        bright[i + 2] = b * k;
      }
      bright[i + 3] = 255;
    }
    const rad = Math.max(3, Math.round(Math.min(width, height) * 0.022 * (0.7 + bloom * 0.8 + halation * 0.6)));
    const glow = fastBoxBlur(bright, width, height, rad);
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i], g = data[i + 1], b = data[i + 2];
      if (bloom > 0.01) {
        r += glow[i] * bloom * 0.72;
        g += glow[i + 1] * bloom * 0.74;
        b += glow[i + 2] * bloom * 0.82;
      }
      if (halation > 0.01) {
        const hLum = glow[i] * 0.45 + glow[i + 1] * 0.35 + glow[i + 2] * 0.2;
        r += hLum * halation * 0.92;
        g += hLum * halation * 0.24;
        b += hLum * halation * 0.56;
      }
      data[i] = clampByte(r);
      data[i + 1] = clampByte(g);
      data[i + 2] = clampByte(b);
    }
  }

  const dist = optics.lensDistortion / 100;
  const ca = optics.chromaticAberration / 100;
  const rgbShift = optics.rgbShift / 100;
  if (Math.abs(dist) > 0.01 || ca > 0.01 || rgbShift > 0.01) {
    const src = new Uint8ClampedArray(data);
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const shiftPx = rgbShift * Math.max(2, width * 0.014);
    const kDist = dist * 0.32;

    for (let y = 0; y < height; y++) {
      const ny = (y - halfH) / Math.max(1, halfH);
      for (let x = 0; x < width; x++) {
        const nx = (x - halfW) / Math.max(1, halfW);
        const r2 = nx * nx + ny * ny;
        const radialScale = 1 + kDist * r2;
        const caFactor = ca * r2 * 0.022;

        const rx = Math.max(0, Math.min(width - 1, Math.round(halfW + nx * halfW * (radialScale + caFactor) + shiftPx)));
        const ry = Math.max(0, Math.min(height - 1, Math.round(halfH + ny * halfH * (radialScale + caFactor))));
        const gx = Math.max(0, Math.min(width - 1, Math.round(halfW + nx * halfW * radialScale)));
        const gy = Math.max(0, Math.min(height - 1, Math.round(halfH + ny * halfH * radialScale)));
        const bx = Math.max(0, Math.min(width - 1, Math.round(halfW + nx * halfW * (radialScale - caFactor) - shiftPx)));
        const by = Math.max(0, Math.min(height - 1, Math.round(halfH + ny * halfH * (radialScale - caFactor) + (rgbShift > 0 ? Math.round(shiftPx * 0.18) : 0))));

        const di = (y * width + x) * 4;
        data[di] = src[(ry * width + rx) * 4];
        data[di + 1] = src[(gy * width + gx) * 4 + 1];
        data[di + 2] = src[(by * width + bx) * 4 + 2];
      }
    }
  }

  const haze = optics.lensHaze / 100;
  const fog = optics.lensFog / 100;
  const leak = optics.lightLeak / 100;
  const leakCol = LEAK_RGB[optics.lightLeakColor] || LEAK_RGB.purple;
  const vig = optics.vignette / 100;

  if (haze > 0.005 || fog > 0.005 || leak > 0.005 || vig > 0.005) {
    const invW = width > 1 ? 1 / (width - 1) : 0;
    const invH = height > 1 ? 1 / (height - 1) : 0;
    for (let y = 0; y < height; y++) {
      const ny = y * invH;
      const cy = (ny - 0.5) * 2;
      for (let x = 0; x < width; x++) {
        const nx = x * invW;
        const cx = (nx - 0.5) * 2;
        const i = (y * width + x) * 4;
        let r = data[i], g = data[i + 1], b = data[i + 2];

        if (haze > 0.005) {
          const veil = haze * 0.24;
          r = r * (1 - veil) + 216 * veil;
          g = g * (1 - veil) + 224 * veil;
          b = b * (1 - veil) + 238 * veil;
        }
        if (fog > 0.005) {
          const edge = clamp01((cx * cx + cy * cy) * 0.52);
          const fAmt = fog * (0.28 + edge * 0.42) * 0.45;
          r = r * (1 - fAmt) + 228 * fAmt;
          g = g * (1 - fAmt) + 236 * fAmt;
          b = b * (1 - fAmt) + 245 * fAmt;
        }
        if (leak > 0.005) {
          const l1 = Math.exp(-Math.pow((nx - 0.06) / 0.36, 2) - Math.pow((ny - 0.28) / 0.52, 2));
          const l2 = Math.exp(-Math.pow((nx - 0.96) / 0.24, 2) - Math.pow((ny - 0.72) / 0.46, 2)) * 0.55;
          const lAmt = clamp01((l1 + l2) * leak * 0.82);
          r = 255 - (255 - r) * (1 - (leakCol[0] / 255) * lAmt);
          g = 255 - (255 - g) * (1 - (leakCol[1] / 255) * lAmt);
          b = 255 - (255 - b) * (1 - (leakCol[2] / 255) * lAmt);
        }
        if (vig > 0.005) {
          const dist2 = cx * cx * 0.72 + cy * cy * 0.78;
          const vMask = clamp01(1 - vig * 0.74 * Math.pow(dist2, 1.35));
          r *= vMask; g *= vMask; b *= vMask;
        }

        data[i] = clampByte(r);
        data[i + 1] = clampByte(g);
        data[i + 2] = clampByte(b);
      }
    }
  }
}
