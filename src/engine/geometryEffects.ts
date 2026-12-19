import type { GeometryAdjustments, GeometryEffectMode, MirrorMode } from '../editor/types';
import { clamp01, clampByte } from './colorProcessing';

export interface GeometryBufferResult {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export const GEOMETRY_EFFECTS: Array<{
  id: GeometryEffectMode;
  label: string;
  shortDesc: string;
}> = [
  { id: 'none', label: 'Original', shortDesc: 'No geometric distortion' },
  { id: 'vertical-stretch', label: 'Vertical Stretch', shortDesc: 'Elongate image vertically' },
  { id: 'extreme-vertical-stretch', label: 'Extreme Vertical Stretch', shortDesc: 'Exaggerated tall Y2K proportions' },
  { id: 'horizontal-stretch', label: 'Horizontal Stretch', shortDesc: 'Widen the frame proportions' },
  { id: 'horizontal-squeeze', label: 'Horizontal Squeeze', shortDesc: 'Compress frame width' },
  { id: 'portrait-elongation', label: 'Portrait Elongation', shortDesc: 'Elongate center portrait area smoothly' },
  { id: 'face-length-illusion', label: 'Face-Length Illusion', shortDesc: 'Subtle localized vertical pull' },
  { id: 'double-portrait', label: 'Double Portrait', shortDesc: 'Side-by-side repeated duplication' },
  { id: 'triple-portrait', label: 'Triple Portrait', shortDesc: 'Three repeated vertical panels' },
  { id: 'four-panel-mirror', label: 'Four Panel Mirror', shortDesc: '2×2 mirrored purikura grid' },
  { id: 'offset-duplication', label: 'Offset Duplication', shortDesc: 'Overlapping shifted ghost panels' },
  { id: 'vertical-mirror-repeat', label: 'Vertical Mirror Repeat', shortDesc: 'Top/bottom mirrored reflection' },
  { id: 'horizontal-mirror-repeat', label: 'Horizontal Mirror Repeat', shortDesc: 'Left/right mirrored reflection' },
  { id: 'split-screen', label: 'Split Screen Distortion', shortDesc: 'Independently shifted horizontal bands' },
  { id: 'asymmetric-stretch', label: 'Asymmetric Stretch', shortDesc: 'Stretch one side more than the other' },
  { id: 'diagonal-skew', label: 'Diagonal Skew', shortDesc: 'Angled geometric shear' },
  { id: 'perspective-pull', label: 'Perspective Pull', shortDesc: 'Trapezoid keystone pull' },
  { id: 'wave-distortion', label: 'Wave Distortion', shortDesc: 'Gentle sinusoidal warp' },
  { id: 'pixel-displacement', label: 'Pixel Displacement', shortDesc: 'Displace horizontal scan regions' },
  { id: 'barrel-distortion', label: 'Barrel Distortion', shortDesc: 'Curved compact-lens bulge' },
  { id: 'pinch-expand', label: 'Pinch and Expand', shortDesc: 'Inward/outward radial warp' },
];

export const MIRROR_MODES: Array<{ id: MirrorMode; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'horizontal', label: 'Horizontal' },
  { id: 'vertical', label: 'Vertical' },
  { id: 'quad', label: 'Quad' },
  { id: 'alternate', label: 'Alternate' },
];

function sampleBilinear(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  sx: number,
  sy: number,
  clampEdge = true
): [number, number, number, number] {
  if (!clampEdge && (sx < 0 || sy < 0 || sx > w - 1 || sy > h - 1)) {
    return [10, 8, 14, 255];
  }
  const cx = Math.max(0, Math.min(w - 1.001, sx));
  const cy = Math.max(0, Math.min(h - 1.001, sy));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const fx = cx - x0;
  const fy = cy - y0;

  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;

  const w00 = (1 - fx) * (1 - fy);
  const w10 = fx * (1 - fy);
  const w01 = (1 - fx) * fy;
  const w11 = fx * fy;

  return [
    src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11,
    src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11,
    src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11,
    src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11,
  ];
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function isGeometryActive(geo?: GeometryAdjustments): boolean {
  if (!geo) return false;
  if (geo.intensity <= 0.1) return false;
  return (
    geo.effect !== 'none' ||
    Math.abs(geo.scaleX - 1) > 0.005 ||
    Math.abs(geo.scaleY - 1) > 0.005 ||
    Math.abs(geo.offsetX) > 0.5 ||
    Math.abs(geo.offsetY) > 0.5 ||
    geo.repeatCount > 1 ||
    geo.mirrorMode !== 'none' ||
    Math.abs(geo.angle) > 0.25 ||
    Math.abs(geo.skewX) > 0.25 ||
    Math.abs(geo.skewY) > 0.25 ||
    Math.abs(geo.perspective) > 0.5 ||
    geo.cropMargin > 0.5 ||
    geo.strength > 0.5
  );
}

export function computeGeometryOutputSize(
  srcW: number,
  srcH: number,
  geo: GeometryAdjustments,
  enabled: boolean
): { width: number; height: number; scaleX: number; scaleY: number } {
  let scaleX = 1;
  let scaleY = 1;
  if (!enabled || !isGeometryActive(geo)) {
    return { width: srcW, height: srcH, scaleX, scaleY };
  }
  const strength = clamp01(geo.strength / 100);
  const eff = geo.effect;
  scaleX = geo.scaleX;
  scaleY = geo.scaleY;

  if (eff === 'vertical-stretch') {
    scaleY *= 1 + (0.28 + strength * 0.38);
  } else if (eff === 'extreme-vertical-stretch') {
    scaleY *= 1 + (0.58 + strength * 0.72);
    scaleX *= Math.max(0.62, 1 - strength * 0.22);
  } else if (eff === 'horizontal-stretch') {
    scaleX *= 1 + (0.32 + strength * 0.48);
  } else if (eff === 'horizontal-squeeze') {
    scaleX *= Math.max(0.42, 0.78 - strength * 0.3);
  }

  let outW = srcW;
  let outH = srcH;
  if (geo.resizeCanvas) {
    outW = Math.round(srcW * scaleX);
    outH = Math.round(srcH * scaleY);
    const maxDim = Math.max(srcW, srcH, 1024);
    if (Math.max(outW, outH) > maxDim * 1.45) {
      const clampScale = (maxDim * 1.45) / Math.max(outW, outH);
      outW = Math.max(24, Math.round(outW * clampScale));
      outH = Math.max(24, Math.round(outH * clampScale));
    }
    outW = Math.max(24, Math.min(2400, outW));
    outH = Math.max(24, Math.min(2400, outH));
  }

  return { width: outW, height: outH, scaleX, scaleY };
}

export function applyGeometryEffects(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  geo: GeometryAdjustments,
  enabled: boolean
): GeometryBufferResult {
  if (!enabled || !isGeometryActive(geo)) {
    return { data: new Uint8ClampedArray(src), width: srcW, height: srcH };
  }

  const strength = clamp01(geo.strength / 100);
  const effectMix = clamp01(geo.intensity / 100);
  const eff = geo.effect;

  // Determine effective canvas output aspect & scale multipliers
  const { width: outW, height: outH, scaleX, scaleY } = computeGeometryOutputSize(srcW, srcH, geo, true);

  const dst = new Uint8ClampedArray(outW * outH * 4);
  const cx = clamp01(geo.centerX);
  const cy = clamp01(geo.centerY);
  const offX = geo.offsetX / 100;
  const offY = geo.offsetY / 100;
  const angleRad = (-geo.angle * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const skewX = Math.tan((-geo.skewX * Math.PI) / 180) + (eff === 'diagonal-skew' ? (0.18 + strength * 0.28) : 0);
  const skewY = Math.tan((-geo.skewY * Math.PI) / 180);
  const persp = (geo.perspective / 100) + (eff === 'perspective-pull' ? 0.35 + strength * 0.45 : 0);
  const cropZoom = 1 - clamp01(geo.cropMargin / 100) * 0.55;

  // Determine effective repeat panels
  let repeatX = Math.max(1, Math.min(4, Math.round(geo.repeatCount)));
  let repeatY = 1;
  let mirrorMode: MirrorMode = geo.mirrorMode;
  if (eff === 'double-portrait') repeatX = Math.max(repeatX, 2);
  if (eff === 'triple-portrait') repeatX = Math.max(repeatX, 3);
  if (eff === 'four-panel-mirror') {
    repeatX = 2;
    repeatY = 2;
    mirrorMode = mirrorMode === 'none' ? 'quad' : mirrorMode;
  }
  if (eff === 'horizontal-mirror-repeat') {
    repeatX = Math.max(repeatX, 2);
    mirrorMode = mirrorMode === 'none' ? 'horizontal' : mirrorMode;
  }
  if (eff === 'vertical-mirror-repeat') {
    repeatY = Math.max(repeatY, 2);
    mirrorMode = mirrorMode === 'none' ? 'vertical' : mirrorMode;
  }

  const gapNorm = Math.max(0, Math.min(0.08, (geo.panelSpacing / 100) * 0.08));

  const regTop = Math.min(geo.regionTop, geo.regionBottom - 0.02);
  const regBottom = Math.max(geo.regionBottom, regTop + 0.02);
  const regLeft = Math.min(geo.regionLeft, geo.regionRight - 0.02);
  const regRight = Math.max(geo.regionRight, regLeft + 0.02);

  for (let y = 0; y < outH; y++) {
    const baseV = outH > 1 ? y / (outH - 1) : 0;
    for (let x = 0; x < outW; x++) {
      const baseU = outW > 1 ? x / (outW - 1) : 0;

      // Soft region mask weight
      let weight = effectMix;
      if (geo.regionEnabled) {
        const dyTop = baseV - regTop;
        const dyBot = regBottom - baseV;
        const dxLeft = baseU - regLeft;
        const dxRight = regRight - baseU;
        const feather = 0.09;
        const mTop = clamp01(dyTop / feather);
        const mBot = clamp01(dyBot / feather);
        const mLeft = clamp01(dxLeft / feather);
        const mRight = clamp01(dxRight / feather);
        weight *= Math.min(mTop, mBot, mLeft, mRight);
      }

      // Compute panel tile coordinates if repeat or mirror is active
      let u = baseU;
      let v = baseV;
      let inGap = false;

      if (repeatX > 1 || repeatY > 1) {
        const totalGapX = gapNorm * (repeatX - 1);
        const totalGapY = gapNorm * (repeatY - 1);
        const cellW = (1 - totalGapX) / repeatX;
        const cellH = (1 - totalGapY) / repeatY;

        const colFloat = baseU / (cellW + gapNorm);
        const colIdx = Math.min(repeatX - 1, Math.floor(colFloat));
        const localX = baseU - colIdx * (cellW + gapNorm);
        if (repeatX > 1 && localX > cellW) inGap = true;

        const rowFloat = baseV / (cellH + gapNorm);
        const rowIdx = Math.min(repeatY - 1, Math.floor(rowFloat));
        const localY = baseV - rowIdx * (cellH + gapNorm);
        if (repeatY > 1 && localY > cellH) inGap = true;

        u = repeatX > 1 ? clamp01(localX / Math.max(0.001, cellW)) : baseU;
        v = repeatY > 1 ? clamp01(localY / Math.max(0.001, cellH)) : baseV;

        if (mirrorMode === 'horizontal' && colIdx % 2 === 1) u = 1 - u;
        if (mirrorMode === 'vertical' && rowIdx % 2 === 1) v = 1 - v;
        if (mirrorMode === 'quad') {
          if (colIdx % 2 === 1) u = 1 - u;
          if (rowIdx % 2 === 1) v = 1 - v;
        }
        if (mirrorMode === 'alternate' && (colIdx + rowIdx) % 2 === 1) u = 1 - u;
      } else if (mirrorMode === 'horizontal') {
        if (u > 0.5) u = 1 - u;
        u *= 2;
      } else if (mirrorMode === 'vertical') {
        if (v > 0.5) v = 1 - v;
        v *= 2;
      } else if (mirrorMode === 'quad') {
        u = u > 0.5 ? (1 - u) * 2 : u * 2;
        v = v > 0.5 ? (1 - v) * 2 : v * 2;
      }

      if (inGap) {
        const di = (y * outW + x) * 4;
        dst[di] = 16;
        dst[di + 1] = 12;
        dst[di + 2] = 20;
        dst[di + 3] = 255;
        continue;
      }

      // Centered UV before global affine transforms
      let dx = u - cx - offX;
      let dy = v - cy - offY;

      // Apply non-linear zoom/crop margin and non-resized scale fallback
      dx /= cropZoom;
      dy /= cropZoom;
      if (!geo.resizeCanvas) {
        dx /= Math.max(0.25, scaleX);
        dy /= Math.max(0.25, scaleY);
      }

      // Perspective trapezoid pull
      if (Math.abs(persp) > 0.005) {
        const denom = Math.max(0.32, 1 + persp * (v - 0.5) * 0.9);
        dx /= denom;
        dy *= 1 + persp * 0.1 * (v - 0.5);
      }

      // Skew & Rotation
      const skX = dx + dy * skewX;
      const skY = dy + dx * skewY;
      dx = skX * cosA - skY * sinA;
      dy = skX * sinA + skY * cosA;

      let tu = dx + cx;
      let tv = dy + cy;

      // Specific named geometric effect warps
      if (eff === 'portrait-elongation') {
        const rx = Math.abs(tu - cx) / 0.48;
        const ry = Math.abs(tv - cy) / 0.48;
        const mask = Math.exp(-(rx * rx * 1.1 + ry * ry * 0.55));
        const pull = 1 + (0.28 + strength * 0.44) * mask;
        tv = cy + (tv - cy) / pull;
      } else if (eff === 'face-length-illusion') {
        const rx = (tu - cx) / 0.34;
        const ry = (tv - cy) / 0.36;
        const mask = Math.exp(-(rx * rx + ry * ry));
        const pull = 1 + (0.14 + strength * 0.24) * mask;
        tv = cy + (tv - cy) / pull;
        tu = cx + (tu - cx) * (1 + (0.04 + strength * 0.07) * mask);
      } else if (eff === 'split-screen') {
        const band = Math.floor(tv * 4);
        const shift = (band % 2 === 0 ? 1 : -1) * (0.04 + strength * 0.12);
        tu = (tu + shift + 1) % 1;
        if (band === 1 || band === 3) {
          tv = cy + (tv - cy) * (0.94 + strength * 0.08);
        }
      } else if (eff === 'asymmetric-stretch') {
        const sideFactor = Math.max(0.45, 0.72 + baseU * (0.55 + strength * 0.55));
        tv = cy + (tv - cy) / sideFactor;
        tu = Math.pow(clamp01(tu), 1 - strength * 0.28);
      } else if (eff === 'wave-distortion') {
        const amp = 0.015 + strength * 0.045;
        tu += Math.sin(tv * Math.PI * 6 + cx * 4) * amp;
        tv += Math.cos(tu * Math.PI * 4 + cy * 3) * (amp * 0.55);
      } else if (eff === 'pixel-displacement') {
        const rowBlock = Math.floor(tv * 28);
        const n = hash1(rowBlock * 1.73 + 9.2);
        if (n > 0.42) {
          tu += (n - 0.71) * (0.06 + strength * 0.24);
        }
      } else if (eff === 'barrel-distortion' || eff === 'pinch-expand') {
        const nx = (tu - cx) * 2;
        const ny = (tv - cy) * 2;
        const r2 = nx * nx + ny * ny;
        const k = eff === 'barrel-distortion' ? 0.28 + strength * 0.55 : -(0.24 + strength * 0.48);
        const radScale = 1 + k * r2 * 0.45;
        tu = cx + (nx * radScale) * 0.5;
        tv = cy + (ny * radScale) * 0.5;
      }

      // Wrap / edge behavior for repeated offset duplications
      const clampEdge = eff !== 'split-screen';
      const [er, eg, eb, ea] = sampleBilinear(src, srcW, srcH, tu * (srcW - 1), tv * (srcH - 1), clampEdge);

      let outR = er;
      let outG = eg;
      let outB = eb;
      const outA = ea;

      // Offset Duplication overlays secondary horizontally shifted ghost portrait
      if (eff === 'offset-duplication') {
        const shiftAmt = (0.14 + strength * 0.22) * (offX >= 0 ? 1 : -1);
        const g1 = sampleBilinear(src, srcW, srcH, (tu - shiftAmt) * (srcW - 1), (tv + 0.015) * (srcH - 1), true);
        const g2 = sampleBilinear(src, srcW, srcH, (tu + shiftAmt * 0.7) * (srcW - 1), (tv - 0.01) * (srcH - 1), true);
        outR = er * 0.52 + g1[0] * 0.31 + g2[0] * 0.17;
        outG = eg * 0.52 + g1[1] * 0.31 + g2[1] * 0.17;
        outB = eb * 0.52 + g1[2] * 0.31 + g2[2] * 0.17;
      }

      // Blend against unwarped coordinate if masked or intensity < 100
      if (weight < 0.999) {
        const [origR, origG, origB] = sampleBilinear(src, srcW, srcH, baseU * (srcW - 1), baseV * (srcH - 1), true);
        outR = origR * (1 - weight) + outR * weight;
        outG = origG * (1 - weight) + outG * weight;
        outB = origB * (1 - weight) + outB * weight;
      }

      const di = (y * outW + x) * 4;
      dst[di] = clampByte(outR);
      dst[di + 1] = clampByte(outG);
      dst[di + 2] = clampByte(outB);
      dst[di + 3] = clampByte(outA);
    }
  }

  return { data: dst, width: outW, height: outH };
}
