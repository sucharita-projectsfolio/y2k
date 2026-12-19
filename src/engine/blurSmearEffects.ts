import type { BlurSmearAdjustments, BlurSmearMode } from '../editor/types';
import { clamp01, clampByte } from './colorProcessing';
import { fastBoxBlur } from './opticalEffects';

export const BLUR_SMEAR_MODES: Array<{ id: BlurSmearMode; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'vertical-motion', label: 'Vertical Motion Blur' },
  { id: 'horizontal-motion', label: 'Horizontal Motion Blur' },
  { id: 'diagonal-motion', label: 'Diagonal Motion Blur' },
  { id: 'directional-smear', label: 'Directional Pixel Smear' },
  { id: 'digital-ghost', label: 'Digital Ghosting' },
  { id: 'double-ghost', label: 'Double-Image Ghosting' },
  { id: 'rgb-ghost-trails', label: 'RGB Ghost Trails' },
  { id: 'soft-diffusion', label: 'Soft Diffusion' },
  { id: 'gaussian-blur', label: 'Gaussian Blur' },
  { id: 'lens-defocus', label: 'Lens Defocus' },
  { id: 'zoom-blur', label: 'Zoom Blur' },
  { id: 'radial-blur', label: 'Radial Blur' },
  { id: 'pixel-smear', label: 'Pixel Smear' },
  { id: 'channel-separation', label: 'Channel Separation' },
  { id: 'motion-echo', label: 'Motion Echo' },
  { id: 'soft-bloom', label: 'Soft Highlight Bloom' },
  { id: 'dreamy-haze', label: 'Dreamy Haze' },
  { id: 'uneven-blur', label: 'Uneven Blur' },
  { id: 'edge-softness', label: 'Edge Softness' },
  { id: 'repeated-exposure', label: 'Repeated Exposure' },
];

function sampleClamp(src: Uint8ClampedArray, w: number, h: number, x: number, y: number): number {
  const cx = Math.max(0, Math.min(w - 1, Math.round(x)));
  const cy = Math.max(0, Math.min(h - 1, Math.round(y)));
  return (cy * w + cx) * 4;
}

export function applyBlurSmearEffects(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  cfg: BlurSmearAdjustments,
  enabled: boolean
): void {
  if (!enabled || cfg.mode === 'none' || cfg.intensity <= 0.5 || cfg.blend <= 0.5) return;

  const strength = clamp01(cfg.intensity / 100);
  const blend = clamp01(cfg.blend / 100) * strength;
  const radNorm = clamp01(cfg.radius / 100);
  const offNorm = clamp01(cfg.offset / 100);
  const dirRad = (cfg.direction * Math.PI) / 180;
  const scaleFactor = Math.max(0.65, Math.min(2.2, Math.max(width, height) / 640));

  const src = new Uint8ClampedArray(data);
  const out = new Uint8ClampedArray(data.length);

  switch (cfg.mode) {
    case 'vertical-motion':
    case 'horizontal-motion':
    case 'diagonal-motion': {
      let ux = Math.cos(dirRad);
      let uy = Math.sin(dirRad);
      if (cfg.mode === 'vertical-motion') {
        ux = 0;
        uy = 1;
      } else if (cfg.mode === 'horizontal-motion') {
        ux = 1;
        uy = 0;
      } else if (cfg.mode === 'diagonal-motion' && cfg.direction === 0) {
        ux = 0.707;
        uy = 0.707;
      }
      const span = Math.max(2, Math.round((4 + radNorm * 22) * scaleFactor));
      const taps = 9;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let r = 0, g = 0, b = 0;
          for (let t = 0; t < taps; t++) {
            const f = t / (taps - 1) - 0.5;
            const i = sampleClamp(src, width, height, x + ux * f * span, y + uy * f * span);
            r += src[i]; g += src[i + 1]; b += src[i + 2];
          }
          const di = (y * width + x) * 4;
          out[di] = r / taps; out[di + 1] = g / taps; out[di + 2] = b / taps; out[di + 3] = src[di + 3];
        }
      }
      break;
    }

    case 'directional-smear':
    case 'pixel-smear': {
      const ux = cfg.mode === 'pixel-smear' ? 1 : Math.cos(dirRad);
      const uy = cfg.mode === 'pixel-smear' ? 0.1 : Math.sin(dirRad);
      const span = Math.max(3, Math.round((8 + radNorm * 28) * scaleFactor));
      const steps = 6;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i0 = (y * width + x) * 4;
          let maxLum = 0.299 * src[i0] + 0.587 * src[i0 + 1] + 0.114 * src[i0 + 2];
          let br = src[i0], bg = src[i0 + 1], bb = src[i0 + 2];
          let accR = src[i0] * 1.15;
          let accG = src[i0 + 1] * 1.15;
          let accB = src[i0 + 2] * 1.15;
          let wSum = 1.15;
          for (let s = 1; s <= steps; s++) {
            const dist = (s / steps) * span;
            const si = sampleClamp(src, width, height, x - ux * dist, y - uy * dist);
            const decay = 1 - (s / (steps + 1)) * 0.52;
            const sr = src[si], sg = src[si + 1], sb = src[si + 2];
            accR += sr * decay;
            accG += sg * decay;
            accB += sb * decay;
            wSum += decay;
            const lum = 0.299 * sr + 0.587 * sg + 0.114 * sb;
            if (lum * decay > maxLum) {
              maxLum = lum * decay;
              br = sr * (0.85 + 0.15 * decay);
              bg = sg * (0.85 + 0.15 * decay);
              bb = sb * (0.85 + 0.15 * decay);
            }
          }
          const avgR = accR / wSum;
          const avgG = accG / wSum;
          const avgB = accB / wSum;
          out[i0] = avgR * 0.55 + br * 0.45;
          out[i0 + 1] = avgG * 0.55 + bg * 0.45;
          out[i0 + 2] = avgB * 0.55 + bb * 0.45;
          out[i0 + 3] = src[i0 + 3];
        }
      }
      break;
    }

    case 'digital-ghost':
    case 'double-ghost':
    case 'motion-echo':
    case 'repeated-exposure': {
      const dxBase = Math.round(Math.cos(dirRad) * (6 + offNorm * 28) * scaleFactor);
      const dyBase = Math.round(Math.sin(dirRad) * (4 + offNorm * 16) * scaleFactor);
      const dx = dxBase === 0 && dyBase === 0 ? Math.round((8 + offNorm * 18) * scaleFactor) : dxBase;
      const dy = dyBase;
      const echoes = cfg.mode === 'repeated-exposure' ? 4 : cfg.mode === 'motion-echo' ? 3 : 2;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i0 = (y * width + x) * 4;
          let r = src[i0] * 0.55;
          let g = src[i0 + 1] * 0.55;
          let b = src[i0 + 2] * 0.55;
          let wSum = 0.55;
          for (let e = 1; e <= echoes; e++) {
            const w = cfg.mode === 'repeated-exposure' ? 0.42 / e : 0.38 / e;
            const si = sampleClamp(src, width, height, x - dx * e * 0.65, y - dy * e * 0.65);
            if (cfg.mode === 'digital-ghost') {
              r = Math.max(r, src[si] * 0.85);
              g = Math.max(g, src[si + 1] * 0.82);
              b = Math.max(b, src[si + 2] * 0.94);
              wSum = 1;
            } else {
              r += src[si] * w;
              g += src[si + 1] * w;
              b += src[si + 2] * w;
              wSum += w;
            }
          }
          out[i0] = r / wSum; out[i0 + 1] = g / wSum; out[i0 + 2] = b / wSum; out[i0 + 3] = src[i0 + 3];
        }
      }
      break;
    }

    case 'rgb-ghost-trails':
    case 'channel-separation': {
      const shift = Math.max(2, Math.round((3 + offNorm * 18) * scaleFactor));
      const ux = Math.cos(dirRad) || 1;
      const uy = Math.sin(dirRad);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i0 = (y * width + x) * 4;
          const ri = sampleClamp(src, width, height, x + ux * shift, y + uy * shift);
          const bi = sampleClamp(src, width, height, x - ux * shift, y - uy * shift);
          if (cfg.mode === 'rgb-ghost-trails') {
            out[i0] = src[i0] * 0.52 + src[ri] * 0.48;
            out[i0 + 1] = src[i0 + 1] * 0.85 + src[ri + 1] * 0.08 + src[bi + 1] * 0.07;
            out[i0 + 2] = src[i0 + 2] * 0.52 + src[bi + 2] * 0.48;
          } else {
            out[i0] = src[ri];
            out[i0 + 1] = src[i0 + 1];
            out[i0 + 2] = src[bi + 2];
          }
          out[i0 + 3] = src[i0 + 3];
        }
      }
      break;
    }

    case 'gaussian-blur':
    case 'lens-defocus':
    case 'soft-diffusion': {
      const r = Math.max(1, Math.round((1 + radNorm * (cfg.mode === 'soft-diffusion' ? 8 : 14)) * scaleFactor));
      const pass1 = fastBoxBlur(src, width, height, r);
      const pass2 = cfg.mode === 'gaussian-blur' ? fastBoxBlur(pass1, width, height, Math.max(1, Math.round(r * 0.7))) : pass1;
      for (let i = 0; i < data.length; i += 4) {
        if (cfg.mode === 'soft-diffusion') {
          out[i] = 255 - (255 - src[i]) * (1 - (pass2[i] / 255) * 0.45);
          out[i + 1] = 255 - (255 - src[i + 1]) * (1 - (pass2[i + 1] / 255) * 0.45);
          out[i + 2] = 255 - (255 - src[i + 2]) * (1 - (pass2[i + 2] / 255) * 0.45);
        } else {
          out[i] = pass2[i]; out[i + 1] = pass2[i + 1]; out[i + 2] = pass2[i + 2];
        }
        out[i + 3] = src[i + 3];
      }
      break;
    }

    case 'soft-bloom':
    case 'dreamy-haze': {
      const r = Math.max(3, Math.round((4 + radNorm * 14) * scaleFactor));
      const glow = fastBoxBlur(src, width, height, r);
      for (let i = 0; i < data.length; i += 4) {
        const lum = (0.299 * glow[i] + 0.587 * glow[i + 1] + 0.114 * glow[i + 2]) / 255;
        const boost = cfg.mode === 'dreamy-haze' ? 0.58 : Math.pow(lum, 1.35) * 0.85;
        out[i] = clampByte(src[i] + glow[i] * boost * (cfg.mode === 'dreamy-haze' ? 0.52 : 0.6));
        out[i + 1] = clampByte(src[i + 1] + glow[i + 1] * boost * (cfg.mode === 'dreamy-haze' ? 0.48 : 0.58));
        out[i + 2] = clampByte(src[i + 2] + glow[i + 2] * boost * 0.68);
        out[i + 3] = src[i + 3];
      }
      break;
    }

    case 'zoom-blur':
    case 'radial-blur': {
      const halfW = width * 0.5;
      const halfH = height * 0.5;
      const taps = 9;
      const zoomAmt = 0.05 + radNorm * 0.18;
      const rotAmt = 0.06 + radNorm * 0.22;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const dx = x - halfW;
          const dy = y - halfH;
          let r = 0, g = 0, b = 0;
          for (let t = 0; t < taps; t++) {
            const f = t / (taps - 1);
            let sx: number;
            let sy: number;
            if (cfg.mode === 'zoom-blur') {
              const s = 1 - f * zoomAmt;
              sx = halfW + dx * s;
              sy = halfH + dy * s;
            } else {
              const a = (f - 0.5) * rotAmt;
              const ca = Math.cos(a), sa = Math.sin(a);
              sx = halfW + dx * ca - dy * sa;
              sy = halfH + dx * sa + dy * ca;
            }
            const si = sampleClamp(src, width, height, sx, sy);
            r += src[si]; g += src[si + 1]; b += src[si + 2];
          }
          const di = (y * width + x) * 4;
          out[di] = r / taps; out[di + 1] = g / taps; out[di + 2] = b / taps; out[di + 3] = src[di + 3];
        }
      }
      break;
    }

    case 'uneven-blur':
    case 'edge-softness': {
      const r = Math.max(2, Math.round((2 + radNorm * 10) * scaleFactor));
      const blurred = fastBoxBlur(src, width, height, r);
      const invW = width > 1 ? 1 / (width - 1) : 0;
      const invH = height > 1 ? 1 / (height - 1) : 0;
      for (let y = 0; y < height; y++) {
        const ny = (y * invH - 0.5) * 2;
        for (let x = 0; x < width; x++) {
          const nx = (x * invW - 0.5) * 2;
          const i = (y * width + x) * 4;
          let m = 0;
          if (cfg.mode === 'edge-softness') {
            m = clamp01(Math.pow(nx * nx + ny * ny, 0.9) * 0.72);
          } else {
            m = clamp01(0.25 + 0.75 * (0.5 + 0.5 * Math.sin(nx * 2.5 + ny * 1.9 + offNorm * 4)));
          }
          out[i] = src[i] * (1 - m) + blurred[i] * m;
          out[i + 1] = src[i + 1] * (1 - m) + blurred[i + 1] * m;
          out[i + 2] = src[i + 2] * (1 - m) + blurred[i + 2] * m;
          out[i + 3] = src[i + 3];
        }
      }
      break;
    }
  }

  for (let i = 0; i < data.length; i += 4) {
    data[i] = clampByte(src[i] * (1 - blend) + out[i] * blend);
    data[i + 1] = clampByte(src[i + 1] * (1 - blend) + out[i + 1] * blend);
    data[i + 2] = clampByte(src[i + 2] * (1 - blend) + out[i + 2] * blend);
  }
}
