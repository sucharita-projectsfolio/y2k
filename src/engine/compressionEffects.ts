import type { DigitalAdjustments } from '../editor/types';
import { clampByte } from './colorProcessing';
import { hashNoise } from './sensorEffects';

export function applyCompressionAndDigitalEffects(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  digital: DigitalAdjustments,
  enabled: boolean,
  seed = 2005
): void {
  if (!enabled) return;

  const jpegDeg = digital.jpegDegradation / 100;
  const passes = Math.max(1, Math.min(6, Math.round(digital.compressionPasses)));
  const ghosting = digital.ghosting / 100;
  const lcdGhost = digital.lcdGhosting / 100;
  const tracking = digital.tapeTracking / 100;
  const broken = digital.brokenJpeg / 100;

  if (jpegDeg > 0.01) {
    const strength = Math.min(1, jpegDeg * (0.65 + (passes - 1) * 0.14));
    const block = 8;
    const quantStep = Math.max(2, Math.round(strength * 38));

    for (let by = 0; by < height; by += block) {
      const yEnd = Math.min(height, by + block);
      for (let bx = 0; bx < width; bx += block) {
        const xEnd = Math.min(width, bx + block);
        let sumY = 0, sumCb = 0, sumCr = 0, count = 0;
        for (let y = by; y < yEnd; y++) {
          for (let x = bx; x < xEnd; x++) {
            const i = (y * width + x) * 4;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            sumY += 0.299 * r + 0.587 * g + 0.114 * b;
            sumCb += -0.168736 * r - 0.331264 * g + 0.5 * b;
            sumCr += 0.5 * r - 0.418688 * g - 0.081312 * b;
            count++;
          }
        }
        const avgY = sumY / count;
        const qC = Math.max(2, quantStep * 0.85);
        const qY = Math.max(1, quantStep * 0.45);
        const avgCb = Math.round((sumCb / count) / qC) * qC;
        const avgCr = Math.round((sumCr / count) / qC) * qC;
        const qAvgY = Math.round(avgY / qY) * qY;

        for (let y = by; y < yEnd; y++) {
          for (let x = bx; x < xEnd; x++) {
            const i = (y * width + x) * 4;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const py = 0.299 * r + 0.587 * g + 0.114 * b;
            const diff = py - avgY;
            const retained = Math.abs(diff) < quantStep * 0.9
              ? qAvgY + diff * (1 - strength * 0.78)
              : py + diff * strength * 0.16;
            const mix = Math.min(0.92, strength * 0.85);
            data[i] = clampByte(r * (1 - mix) + (retained + 1.402 * avgCr) * mix);
            data[i + 1] = clampByte(g * (1 - mix) + (retained - 0.344136 * avgCb - 0.714136 * avgCr) * mix);
            data[i + 2] = clampByte(b * (1 - mix) + (retained + 1.772 * avgCb) * mix);
          }
        }
      }
    }
  }

  if (ghosting > 0.01 || lcdGhost > 0.01) {
    const src = new Uint8ClampedArray(data);
    const shift1 = Math.max(2, Math.round(width * 0.012));
    const shift2 = Math.max(4, Math.round(width * 0.026));
    const amt = Math.min(0.65, ghosting * 0.42 + lcdGhost * 0.48);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const g1 = (y * width + Math.max(0, x - shift1)) * 4;
        const g2 = (y * width + Math.max(0, x - shift2)) * 4;
        data[i] = clampByte(src[i] * (1 - amt * 0.55) + src[g1] * (amt * 0.38) + src[g2] * (amt * 0.17));
        data[i + 1] = clampByte(src[i + 1] * (1 - amt * 0.5) + src[g1 + 1] * (amt * 0.34) + src[g2 + 1] * (amt * 0.16));
        data[i + 2] = clampByte(src[i + 2] * (1 - amt * 0.48) + src[g1 + 2] * (amt * 0.34) + src[g2 + 2] * (amt * 0.14));
      }
    }
  }

  if (tracking > 0.01) {
    const src = new Uint8ClampedArray(data);
    const bandY1 = Math.floor(height * 0.72);
    const bandY2 = Math.floor(height * 0.88);
    for (let y = 0; y < height; y++) {
      const inBand = (y >= bandY1 && y <= bandY2) || (y > height * 0.14 && y < height * 0.19);
      const jitter = inBand
        ? Math.round((Math.sin(y * 0.55) * 0.6 + (hashNoise(1, y, seed) - 0.5) * 1.4) * tracking * 18)
        : Math.round(Math.sin(y * 0.09) * tracking * 2.5);
      const noiseBurst = inBand ? tracking * 42 * (hashNoise(7, y, seed + 5) > 0.5 ? 1 : 0.25) : 0;
      for (let x = 0; x < width; x++) {
        const sx = Math.max(0, Math.min(width - 1, x + jitter));
        const si = (y * width + sx) * 4;
        const di = (y * width + x) * 4;
        const sp = noiseBurst > 0 ? (hashNoise(x, y, seed + 13) - 0.5) * noiseBurst : 0;
        data[di] = clampByte(src[si] + sp);
        data[di + 1] = clampByte(src[si + 1] + sp);
        data[di + 2] = clampByte(src[si + 2] + sp * 1.1);
      }
    }
  }

  if (broken > 0.01) {
    const src = new Uint8ClampedArray(data);
    const strips = Math.max(2, Math.round(broken * 12));
    for (let s = 0; s < strips; s++) {
      const startY = Math.floor(hashNoise(s, 11, seed + 41) * height);
      const stripH = Math.max(4, Math.floor((0.02 + hashNoise(s, 17, seed + 43) * 0.08) * height));
      const shiftX = Math.round((hashNoise(s, 23, seed + 47) - 0.5) * width * 0.18 * broken);
      const chromaFlip = hashNoise(s, 29, seed + 53);
      const endY = Math.min(height, startY + stripH);

      for (let y = startY; y < endY; y++) {
        for (let x = 0; x < width; x++) {
          const sx = (x + shiftX + width) % width;
          const si = (y * width + sx) * 4;
          const di = (y * width + x) * 4;
          if (chromaFlip < 0.35) {
            data[di] = clampByte(src[si] * 0.7 + 72);
            data[di + 1] = clampByte(src[si + 1] * 0.5);
            data[di + 2] = clampByte(src[si + 2] * 0.85 + 48);
          } else if (chromaFlip < 0.65) {
            data[di] = clampByte(src[si] * 0.45);
            data[di + 1] = clampByte(src[si + 1] * 0.8 + 44);
            data[di + 2] = clampByte(src[si + 2] * 0.8 + 60);
          } else {
            data[di] = src[si];
            data[di + 1] = src[si + 1];
            data[di + 2] = src[si + 2];
          }
        }
      }
    }
  }

  const hDisp = (digital.horizontalDisplacement ?? 0) / 100;
  const vDisp = (digital.verticalDisplacement ?? 0) / 100;
  if (hDisp > 0.01 || vDisp > 0.01) {
    const src = new Uint8ClampedArray(data);
    const maxShiftX = Math.max(2, Math.round(width * 0.045 * hDisp));
    const maxShiftY = Math.max(2, Math.round(height * 0.045 * vDisp));
    for (let y = 0; y < height; y++) {
      const bandX = Math.floor(y / 6);
      const sxOff = hDisp > 0.01 && hashNoise(bandX, 3, seed + 61) > 0.45
        ? Math.round((hashNoise(bandX, 5, seed + 67) - 0.5) * 2 * maxShiftX)
        : 0;
      for (let x = 0; x < width; x++) {
        const bandY = Math.floor(x / 8);
        const syOff = vDisp > 0.01 && hashNoise(3, bandY, seed + 71) > 0.52
          ? Math.round((hashNoise(7, bandY, seed + 73) - 0.5) * 2 * maxShiftY)
          : 0;
        const sx = Math.max(0, Math.min(width - 1, x + sxOff));
        const sy = Math.max(0, Math.min(height - 1, y + syOff));
        const si = (sy * width + sx) * 4;
        const di = (y * width + x) * 4;
        data[di] = src[si];
        data[di + 1] = src[si + 1];
        data[di + 2] = src[si + 2];
      }
    }
  }

  const misalign = (digital.channelMisalignment ?? 0) / 100;
  if (misalign > 0.01) {
    const src = new Uint8ClampedArray(data);
    const rxOff = Math.max(1, Math.round(misalign * Math.max(3, width * 0.012)));
    const byOff = Math.max(1, Math.round(misalign * Math.max(2, height * 0.008)));
    for (let y = 0; y < height; y++) {
      const by = Math.max(0, Math.min(height - 1, y + byOff));
      for (let x = 0; x < width; x++) {
        const rx = Math.max(0, Math.min(width - 1, x + rxOff));
        const bx = Math.max(0, Math.min(width - 1, x - Math.round(rxOff * 0.7)));
        const di = (y * width + x) * 4;
        data[di] = src[(y * width + rx) * 4];
        data[di + 2] = src[(by * width + bx) * 4 + 2];
      }
    }
  }

  const uneven = (digital.unevenCompression ?? 0) / 100;
  if (uneven > 0.01) {
    const block = 12;
    for (let by = 0; by < height; by += block) {
      const yEnd = Math.min(height, by + block);
      for (let bx = 0; bx < width; bx += block) {
        const patchNoise = hashNoise(Math.floor(bx / block), Math.floor(by / block), seed + 89);
        if (patchNoise < 1 - uneven * 0.65) continue;
        const xEnd = Math.min(width, bx + block);
        let sr = 0, sg = 0, sb = 0, c = 0;
        for (let y = by; y < yEnd; y++) {
          for (let x = bx; x < xEnd; x++) {
            const i = (y * width + x) * 4;
            sr += data[i]; sg += data[i + 1]; sb += data[i + 2]; c++;
          }
        }
        const ar = sr / c, ag = sg / c, ab = sb / c;
        const mix = Math.min(0.82, uneven * (0.45 + patchNoise * 0.45));
        for (let y = by; y < yEnd; y++) {
          for (let x = bx; x < xEnd; x++) {
            const i = (y * width + x) * 4;
            data[i] = clampByte(data[i] * (1 - mix) + ar * mix);
            data[i + 1] = clampByte(data[i + 1] * (1 - mix) + ag * mix);
            data[i + 2] = clampByte(data[i + 2] * (1 - mix) + ab * mix);
          }
        }
      }
    }
  }
}
