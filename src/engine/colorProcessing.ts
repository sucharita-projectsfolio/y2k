import type { BasicAdjustments, ColourAdjustments, CurvePoint } from '../editor/types';

export function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function buildToneLUT(points: CurvePoint[]): Uint8Array {
  const lut = new Uint8Array(256);
  const sorted = [...points].sort((a, b) => a.x - b.x);
  if (sorted.length < 2) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  const pts: CurvePoint[] = [];
  if (sorted[0].x > 0) pts.push({ x: 0, y: sorted[0].y });
  for (const p of sorted) pts.push({ x: clamp01(p.x), y: clamp01(p.y) });
  if (pts[pts.length - 1].x < 1) pts.push({ x: 1, y: pts[pts.length - 1].y });

  const n = pts.length;
  const d: number[] = [];
  const m: number[] = new Array(n).fill(0);

  for (let i = 0; i < n - 1; i++) {
    const dx = Math.max(1e-5, pts[i + 1].x - pts[i].x);
    d.push((pts[i + 1].y - pts[i].y) / dx);
  }
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else m[i] = (d[i - 1] + d[i]) * 0.5;
  }

  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * d[i];
        m[i + 1] = t * b * d[i];
      }
    }
  }

  let seg = 0;
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    while (seg < n - 2 && x > pts[seg + 1].x) seg++;
    const x0 = pts[seg].x;
    const x1 = pts[seg + 1].x;
    const h = Math.max(1e-5, x1 - x0);
    const t = clamp01((x - x0) / h);
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const y = h00 * pts[seg].y + h10 * h * m[seg] + h01 * pts[seg + 1].y + h11 * h * m[seg + 1];
    lut[i] = Math.round(clamp01(y) * 255);
  }

  return lut;
}

export function applyColorProcessing(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  basic: BasicAdjustments,
  colour: ColourAdjustments,
  enableBasic: boolean,
  enableColour: boolean
): void {
  if (!enableBasic && !enableColour) return;

  const lut = enableColour ? buildToneLUT(colour.curveMaster) : null;
  const exposureMul = enableBasic ? Math.pow(2, basic.exposure / 55) : 1;
  const brightnessOff = enableBasic ? basic.brightness * 1.15 : 0;
  const contrastFactor = enableBasic ? Math.pow((basic.contrast + 100) / 100, 1.35) : 1;
  const satFactor = enableBasic ? Math.max(0, (basic.saturation + 100) / 100) : 1;
  const temp = enableBasic ? basic.temperature / 100 : 0;
  const tint = enableBasic ? basic.tint / 100 : 0;
  const highlights = enableBasic ? basic.highlights / 100 : 0;
  const shadows = enableBasic ? basic.shadows / 100 : 0;
  const blacks = enableBasic ? basic.blacks / 100 : 0;
  const whites = enableBasic ? basic.whites / 100 : 0;
  const fade = enableBasic ? basic.fade / 100 : 0;
  const drCompress = enableBasic ? basic.dynamicRangeCompress / 100 : 0;
  const hClip = enableBasic ? basic.highlightClip / 100 : 0;
  const sCrush = enableBasic ? basic.shadowCrush / 100 : 0;
  const uneven = enableBasic ? basic.unevenExposure / 100 : 0;

  const rGain = enableColour ? 1 + colour.redChannel / 100 : 1;
  const gGain = enableColour ? 1 + colour.greenChannel / 100 : 1;
  const bGain = enableColour ? 1 + colour.blueChannel / 100 : 1;
  const gmCast = enableColour ? colour.greenMagentaCast / 100 : 0;
  const cyanSh = enableColour ? colour.cyanShadowCast / 100 : 0;
  const purpHi = enableColour ? colour.purpleHighlightCast / 100 : 0;

  const stR = enableColour ? colour.shadowTintR * 0.45 : 0;
  const stG = enableColour ? colour.shadowTintG * 0.45 : 0;
  const stB = enableColour ? colour.shadowTintB * 0.45 : 0;
  const htR = enableColour ? colour.highlightTintR * 0.45 : 0;
  const htG = enableColour ? colour.highlightTintG * 0.45 : 0;
  const htB = enableColour ? colour.highlightTintB * 0.45 : 0;

  const depthBits = enableColour ? Math.max(2, Math.min(8, Math.round(colour.colorDepthBits))) : 8;
  const depthLevels = depthBits < 8 ? Math.pow(2, depthBits) - 1 : 0;

  const invW = width > 0 ? 1 / width : 0;
  const invH = height > 0 ? 1 / height : 0;

  for (let y = 0; y < height; y++) {
    const ny = y * invH;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (enableBasic) {
        if (uneven > 0.001) {
          const nx = x * invW;
          const drift =
            1 +
            uneven *
              (0.22 * (0.5 - nx) + 0.16 * (0.45 - ny) + 0.1 * Math.sin(nx * 3.14) * Math.cos(ny * 2.2));
          r *= drift;
          g *= drift;
          b *= drift;
        }

        r = r * exposureMul + brightnessOff;
        g = g * exposureMul + brightnessOff;
        b = b * exposureMul + brightnessOff;

        if (temp !== 0) {
          r += temp * 32;
          g += temp * 5;
          b -= temp * 34;
        }
        if (tint !== 0) {
          r += tint * 18;
          g -= tint * 26;
          b += tint * 18;
        }

        const lumN = clamp01((0.299 * r + 0.587 * g + 0.114 * b) / 255);
        const shadowMask = (1 - lumN) * (1 - lumN);
        const highlightMask = lumN * lumN;
        const blackMask = Math.pow(1 - lumN, 3.5);
        const whiteMask = Math.pow(lumN, 3.5);

        const toneShift =
          shadows * 58 * shadowMask +
          highlights * 58 * highlightMask +
          blacks * 45 * blackMask +
          whites * 45 * whiteMask;

        r += toneShift;
        g += toneShift;
        b += toneShift;

        if (drCompress > 0.001) {
          const cr = r / 255;
          const cg = g / 255;
          const cb = b / 255;
          const k = 1 + drCompress * 2.2;
          const denom = 1 - Math.exp(-k);
          r = r * (1 - drCompress * 0.55) + ((1 - Math.exp(-Math.max(0, cr) * k)) / denom) * 255 * drCompress * 0.55;
          g = g * (1 - drCompress * 0.55) + ((1 - Math.exp(-Math.max(0, cg) * k)) / denom) * 255 * drCompress * 0.55;
          b = b * (1 - drCompress * 0.55) + ((1 - Math.exp(-Math.max(0, cb) * k)) / denom) * 255 * drCompress * 0.55;
        }

        r = (r - 128) * contrastFactor + 128;
        g = (g - 128) * contrastFactor + 128;
        b = (b - 128) * contrastFactor + 128;

        if (hClip > 0.001) {
          const thresh = 255 - hClip * 78;
          r = r > thresh ? 255 : (r / thresh) * 255 * hClip + r * (1 - hClip);
          g = g > thresh ? 255 : (g / thresh) * 255 * hClip + g * (1 - hClip);
          b = b > thresh ? 255 : (b / thresh) * 255 * hClip + b * (1 - hClip);
        }

        if (sCrush > 0.001) {
          const floor = sCrush * 62;
          const invSpan = 255 / Math.max(1, 255 - floor);
          r = r <= floor ? 0 : (r - floor) * invSpan;
          g = g <= floor ? 0 : (g - floor) * invSpan;
          b = b <= floor ? 0 : (b - floor) * invSpan;
        }

        if (satFactor !== 1) {
          const gray = 0.299 * r + 0.587 * g + 0.114 * b;
          r = gray + (r - gray) * satFactor;
          g = gray + (g - gray) * satFactor;
          b = gray + (b - gray) * satFactor;
        }
      }

      if (enableColour) {
        r *= rGain;
        g *= gGain;
        b *= bGain;

        if (gmCast !== 0) {
          r += gmCast * 16;
          g -= gmCast * 20;
          b += gmCast * 14;
        }

        if (lut) {
          r = lut[clampByte(Math.round(r))];
          g = lut[clampByte(Math.round(g))];
          b = lut[clampByte(Math.round(b))];
        }

        const lumN = clamp01((0.299 * r + 0.587 * g + 0.114 * b) / 255);
        const sMask = Math.pow(1 - lumN, 1.8);
        const hMask = Math.pow(lumN, 1.7);

        r += stR * sMask + htR * hMask;
        g += stG * sMask + htG * hMask;
        b += stB * sMask + htB * hMask;

        if (cyanSh > 0.001) {
          r -= cyanSh * 28 * sMask;
          g += cyanSh * 18 * sMask;
          b += cyanSh * 36 * sMask;
        }
        if (purpHi > 0.001) {
          r += purpHi * 24 * hMask;
          g -= purpHi * 14 * hMask;
          b += purpHi * 32 * hMask;
        }
      }

      if (enableBasic && fade > 0.001) {
        const lift = fade * 42;
        const compress = 1 - fade * 0.2;
        r = r * compress + lift;
        g = g * compress + lift;
        b = b * compress + lift;
      }

      if (depthLevels > 0) {
        r = Math.round((clampByte(r) / 255) * depthLevels) * (255 / depthLevels);
        g = Math.round((clampByte(g) / 255) * depthLevels) * (255 / depthLevels);
        b = Math.round((clampByte(b) / 255) * depthLevels) * (255 / depthLevels);
      }

      data[i] = clampByte(r);
      data[i + 1] = clampByte(g);
      data[i + 2] = clampByte(b);
    }
  }
}
