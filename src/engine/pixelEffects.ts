import type { DigitalAdjustments, SamplingMode, TextureAdjustments } from '../editor/types';
import { clampByte } from './colorProcessing';

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => (v + 0.5) / 16 - 0.5);

function sampleBilinear(
  src: Uint8ClampedArray,
  sw: number,
  sh: number,
  u: number,
  v: number,
  out: [number, number, number]
): void {
  const x = Math.max(0, Math.min(sw - 1.001, u * (sw - 1)));
  const y = Math.max(0, Math.min(sh - 1.001, v * (sh - 1)));
  const x0 = x | 0;
  const y0 = y | 0;
  const fx = x - x0;
  const fy = y - y0;
  const x1 = Math.min(sw - 1, x0 + 1);
  const y1 = Math.min(sh - 1, y0 + 1);

  const i00 = (y0 * sw + x0) * 4;
  const i10 = (y0 * sw + x1) * 4;
  const i01 = (y1 * sw + x0) * 4;
  const i11 = (y1 * sw + x1) * 4;

  for (let c = 0; c < 3; c++) {
    const top = src[i00 + c] + (src[i10 + c] - src[i00 + c]) * fx;
    const bot = src[i01 + c] + (src[i11 + c] - src[i01 + c]) * fx;
    out[c] = top + (bot - top) * fy;
  }
}

function cubicWeight(t: number): number {
  const a = -0.5;
  const at = Math.abs(t);
  if (at <= 1) return (a + 2) * at * at * at - (a + 3) * at * at + 1;
  if (at < 2) return a * at * at * at - 5 * a * at * at + 8 * a * at - 4 * a;
  return 0;
}

function sampleBicubic(
  src: Uint8ClampedArray,
  sw: number,
  sh: number,
  u: number,
  v: number,
  out: [number, number, number]
): void {
  const x = u * (sw - 1);
  const y = v * (sh - 1);
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let r = 0, g = 0, b = 0, wSum = 0;
  for (let m = -1; m <= 2; m++) {
    const py = Math.max(0, Math.min(sh - 1, iy + m));
    const wy = cubicWeight(y - (iy + m));
    for (let n = -1; n <= 2; n++) {
      const px = Math.max(0, Math.min(sw - 1, ix + n));
      const w = wy * cubicWeight(x - (ix + n));
      const idx = (py * sw + px) * 4;
      r += src[idx] * w;
      g += src[idx + 1] * w;
      b += src[idx + 2] * w;
      wSum += w;
    }
  }
  const inv = wSum > 1e-5 ? 1 / wSum : 1;
  out[0] = clampByte(r * inv);
  out[1] = clampByte(g * inv);
  out[2] = clampByte(b * inv);
}

export function applyResolutionSimulation(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  texture: TextureAdjustments,
  digital: DigitalAdjustments,
  enableTexture: boolean,
  enableDigital: boolean
): void {
  const virtW = enableTexture ? texture.virtualResolution : 0;
  const pxSize = enableTexture ? Math.max(1, Math.round(texture.pixelSize)) : 1;
  const stretch = enableDigital ? digital.pixelStretch / 100 : 0;
  const mode: SamplingMode = enableTexture ? texture.samplingMode : 'bilinear';

  if (virtW <= 0 && pxSize <= 1 && stretch <= 0.01) return;

  let sw = width;
  let sh = height;
  if (virtW > 0 && virtW < width) {
    const aspect = height / Math.max(1, width);
    sw = Math.max(64, Math.round(virtW));
    sh = Math.max(48, Math.round(sw * aspect));
  }
  if (pxSize > 1) {
    sw = Math.max(32, Math.round(sw / pxSize));
    sh = Math.max(24, Math.round(sh / pxSize));
  }
  if (stretch > 0.01) {
    sh = Math.max(24, Math.round(sh * (1 - stretch * 0.42)));
  }

  if (sw >= width && sh >= height && stretch <= 0.01) return;

  const small = new Uint8ClampedArray(sw * sh * 4);
  const sample: [number, number, number] = [0, 0, 0];
  const blockX = width / sw;
  const blockY = height / sh;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const dst = (y * sw + x) * 4;
      if (mode === 'nearest') {
        const sx = Math.min(width - 1, Math.floor((x + 0.5) * blockX));
        const sy = Math.min(height - 1, Math.floor((y + 0.5) * blockY));
        const src = (sy * width + sx) * 4;
        small[dst] = data[src];
        small[dst + 1] = data[src + 1];
        small[dst + 2] = data[src + 2];
        small[dst + 3] = 255;
      } else {
        const x0 = Math.floor(x * blockX);
        const y0 = Math.floor(y * blockY);
        const x1 = Math.min(width, Math.max(x0 + 1, Math.ceil((x + 1) * blockX)));
        const y1 = Math.min(height, Math.max(y0 + 1, Math.ceil((y + 1) * blockY)));
        let r = 0, g = 0, b = 0, n = 0;
        for (let py = y0; py < y1; py++) {
          for (let px = x0; px < x1; px++) {
            const si = (py * width + px) * 4;
            r += data[si];
            g += data[si + 1];
            b += data[si + 2];
            n++;
          }
        }
        const inv = n > 0 ? 1 / n : 1;
        small[dst] = r * inv;
        small[dst + 1] = g * inv;
        small[dst + 2] = b * inv;
        small[dst + 3] = 255;
      }
    }
  }

  const invW = width > 1 ? 1 / (width - 1) : 0;
  const invH = height > 1 ? 1 / (height - 1) : 0;

  for (let y = 0; y < height; y++) {
    const v = y * invH;
    const ny = Math.min(sh - 1, Math.floor(v * sh));
    for (let x = 0; x < width; x++) {
      const u = x * invW;
      const dst = (y * width + x) * 4;
      if (mode === 'nearest') {
        const nx = Math.min(sw - 1, Math.floor(u * sw));
        const si = (ny * sw + nx) * 4;
        data[dst] = small[si];
        data[dst + 1] = small[si + 1];
        data[dst + 2] = small[si + 2];
      } else if (mode === 'bicubic') {
        sampleBicubic(small, sw, sh, u, v, sample);
        data[dst] = sample[0];
        data[dst + 1] = sample[1];
        data[dst + 2] = sample[2];
      } else {
        sampleBilinear(small, sw, sh, u, v, sample);
        data[dst] = sample[0];
        data[dst + 1] = sample[1];
        data[dst + 2] = sample[2];
      }
    }
  }
}

export function applyDigitalDisplayEffects(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  digital: DigitalAdjustments,
  enabled: boolean
): void {
  if (!enabled) return;

  const dither = digital.dithering / 100;
  const banding = digital.colorBanding / 100;
  const posterize = digital.posterize / 100;
  const chromaSub = digital.chromaSubsampling / 100;
  const chromaBleed = digital.chromaBleed / 100;

  if (chromaSub > 0.01 || chromaBleed > 0.01) {
    const rad = Math.max(1, Math.round(chromaSub * 2 + chromaBleed * 4));
    const copy = new Uint8ClampedArray(data);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const y0 = 0.299 * copy[i] + 0.587 * copy[i + 1] + 0.114 * copy[i + 2];
        let cbSum = 0, crSum = 0, cnt = 0;
        const startX = Math.max(0, x - rad);
        const endX = Math.min(width - 1, x + rad);
        for (let sx = startX; sx <= endX; sx++) {
          const si = (y * width + sx) * 4;
          const r = copy[si];
          const g = copy[si + 1];
          const b = copy[si + 2];
          cbSum += -0.168736 * r - 0.331264 * g + 0.5 * b;
          crSum += 0.5 * r - 0.418688 * g - 0.081312 * b;
          cnt++;
        }
        const cb = cbSum / cnt;
        const cr = crSum / cnt;
        const mix = Math.min(1, chromaSub * 0.7 + chromaBleed * 0.85);
        data[i] = clampByte(copy[i] * (1 - mix) + (y0 + 1.402 * cr) * mix);
        data[i + 1] = clampByte(copy[i + 1] * (1 - mix) + (y0 - 0.344136 * cb - 0.714136 * cr) * mix);
        data[i + 2] = clampByte(copy[i + 2] * (1 - mix) + (y0 + 1.772 * cb) * mix);
      }
    }
  }

  if (dither > 0.01 || banding > 0.01 || posterize > 0.01) {
    const levels = posterize > 0.01
      ? Math.max(3, Math.round(28 - posterize * 24))
      : banding > 0.01
        ? Math.max(5, Math.round(48 - banding * 38))
        : dither > 0.01
          ? Math.max(6, Math.round(24 - dither * 16))
          : 255;

    const step = 255 / Math.max(1, levels - 1);
    const ditherAmp = dither * step * 1.15;

    for (let y = 0; y < height; y++) {
      const by = (y & 3) * 4;
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const bVal = BAYER_4X4[by + (x & 3)] * ditherAmp;
        const r = clampByte(data[i] + bVal);
        const g = clampByte(data[i + 1] + bVal);
        const b = clampByte(data[i + 2] + bVal);

        if (levels < 255) {
          data[i] = clampByte(Math.round(r / step) * step);
          data[i + 1] = clampByte(Math.round(g / step) * step);
          data[i + 2] = clampByte(Math.round(b / step) * step);
        } else {
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
        }
      }
    }
  }
}
