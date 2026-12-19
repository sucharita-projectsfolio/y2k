import type {
  CameraFrameStyle,
  DateStampColor,
  DigitalAdjustments,
  OverlaySettings,
} from '../editor/types';
import { clampByte } from './colorProcessing';
import { hashNoise } from './sensorEffects';

export function applyDisplayTextureEffects(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  digital: DigitalAdjustments,
  enabled: boolean
): void {
  if (!enabled) return;
  const scan = digital.scanlines / 100;
  const interlace = digital.interlacing / 100;
  const crt = digital.crtMask / 100;
  if (scan <= 0.005 && interlace <= 0.005 && crt <= 0.005) return;

  for (let y = 0; y < height; y++) {
    const rowDark =
      (scan > 0.005 && y % 2 === 1 ? 1 - scan * 0.36 : 1) *
      (interlace > 0.005 && y % 2 === 0 ? 1 - interlace * 0.28 : 1);
    const interlaceShift = interlace > 0.005 && y % 2 === 0 ? Math.round(interlace * 2) : 0;

    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const sx = interlaceShift ? Math.max(0, Math.min(width - 1, x - interlaceShift)) : x;
      const si = (y * width + sx) * 4;
      let r = data[si] * rowDark;
      let g = data[si + 1] * rowDark;
      let b = data[si + 2] * rowDark;

      if (crt > 0.005) {
        const sub = x % 3;
        const boost = 1 + crt * 0.22;
        const dim = 1 - crt * 0.24;
        if (sub === 0) { r *= boost; g *= dim; b *= dim; }
        else if (sub === 1) { r *= dim; g *= boost; b *= dim; }
        else { r *= dim; g *= dim; b *= boost; }
      }

      data[i] = clampByte(r);
      data[i + 1] = clampByte(g);
      data[i + 2] = clampByte(b);
    }
  }
}

const STAMP_COLORS: Record<DateStampColor, { main: string; glow: string }> = {
  orange: { main: '#ff7b1c', glow: 'rgba(255, 92, 18, 0.72)' },
  amber: { main: '#ffb02e', glow: 'rgba(255, 160, 26, 0.65)' },
  yellow: { main: '#f6e05e', glow: 'rgba(246, 224, 94, 0.62)' },
  white: { main: '#f4f6f9', glow: 'rgba(210, 232, 255, 0.55)' },
  black: { main: '#14171d', glow: 'rgba(255, 255, 255, 0.16)' },
  cyan: { main: '#8de8ff', glow: 'rgba(110, 218, 255, 0.7)' },
};

export function drawOverlaysOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  overlays: OverlaySettings,
  enabled: boolean,
  seed = 2003
): void {
  if (!enabled) return;

  if (overlays.dust > 1) {
    const count = Math.round((overlays.dust / 100) * 65);
    ctx.save();
    for (let k = 0; k < count; k++) {
      const px = hashNoise(k, 1, seed + 201) * width;
      const py = hashNoise(k, 2, seed + 203) * height;
      const rad = 0.6 + hashNoise(k, 3, seed + 207) * (Math.min(width, height) * 0.0028);
      const bright = hashNoise(k, 4, seed + 211) > 0.35;
      ctx.fillStyle = bright
        ? `rgba(235, 240, 250, ${0.22 + hashNoise(k, 5, seed) * 0.42})`
        : `rgba(18, 20, 26, ${0.28 + hashNoise(k, 6, seed) * 0.42})`;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (overlays.hairArtifacts > 1) {
    const hairs = Math.max(1, Math.round((overlays.hairArtifacts / 100) * 6));
    ctx.save();
    ctx.lineCap = 'round';
    for (let k = 0; k < hairs; k++) {
      const x0 = hashNoise(k, 9, seed + 301) * width;
      const y0 = hashNoise(k, 10, seed + 303) * height;
      const len = (0.04 + hashNoise(k, 11, seed + 307) * 0.09) * Math.min(width, height);
      const ang = hashNoise(k, 12, seed + 311) * Math.PI * 2;
      ctx.strokeStyle = k % 2 === 0 ? 'rgba(235, 238, 245, 0.34)' : 'rgba(15, 16, 22, 0.44)';
      ctx.lineWidth = Math.max(0.75, Math.min(width, height) * 0.0014);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + Math.cos(ang + 0.6) * len * 0.5, y0 + Math.sin(ang + 0.6) * len * 0.5, x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (overlays.scratches > 1) {
    const count = Math.max(1, Math.round((overlays.scratches / 100) * 9));
    ctx.save();
    for (let k = 0; k < count; k++) {
      const sx = hashNoise(k, 21, seed + 401) * width;
      const yStart = hashNoise(k, 22, seed + 403) * height * 0.35;
      const yEnd = yStart + (0.3 + hashNoise(k, 23, seed + 407) * 0.65) * height;
      ctx.strokeStyle = k % 3 === 0 ? 'rgba(20, 22, 26, 0.32)' : 'rgba(245, 248, 255, 0.24)';
      ctx.lineWidth = Math.max(0.6, width * 0.0009);
      ctx.beginPath();
      ctx.moveTo(sx, yStart);
      ctx.lineTo(sx + (hashNoise(k, 24, seed) - 0.5) * 4, Math.min(height, yEnd));
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFrameStyle(ctx, width, height, overlays.frameStyle);

  if (overlays.dateStampEnabled && overlays.dateStampText.trim()) {
    const scale = (overlays.dateStampSize || 100) / 100;
    const fontSize = Math.max(12, Math.round(Math.min(width, height) * 0.044 * scale));
    const padX = Math.round(width * 0.055);
    const padY = Math.round(height * 0.055);
    const palette = STAMP_COLORS[overlays.dateStampColor] || STAMP_COLORS.orange;

    ctx.save();
    ctx.font = `600 ${fontSize}px "IBM Plex Mono", "Courier New", monospace`;
    ctx.textBaseline = 'middle';

    let x = width - padX;
    let y = height - padY;
    ctx.textAlign = 'right';
    if (overlays.dateStampPosition === 'bottom-left') { x = padX; y = height - padY; ctx.textAlign = 'left'; }
    else if (overlays.dateStampPosition === 'top-right') { x = width - padX; y = padY; ctx.textAlign = 'right'; }
    else if (overlays.dateStampPosition === 'top-left') { x = padX; y = padY; ctx.textAlign = 'left'; }

    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.28));
    ctx.fillStyle = palette.main;
    ctx.fillText(overlays.dateStampText, x, y);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.88;
    ctx.fillText(overlays.dateStampText, x, y);
    ctx.restore();
  }
}

function drawFrameStyle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: CameraFrameStyle
): void {
  if (style === 'none') return;
  ctx.save();
  const minDim = Math.min(w, h);

  if (style === 'lcd') {
    const m = Math.round(minDim * 0.05);
    const arm = Math.round(minDim * 0.075);
    const lw = Math.max(1.5, Math.round(minDim * 0.004));
    ctx.strokeStyle = 'rgba(225, 244, 255, 0.72)';
    ctx.lineWidth = lw;
    const drawCorner = (x: number, y: number, dx: number, dy: number) => {
      ctx.beginPath(); ctx.moveTo(x + dx * arm, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * arm); ctx.stroke();
    };
    drawCorner(m, m, 1, 1); drawCorner(w - m, m, -1, 1); drawCorner(m, h - m, 1, -1); drawCorner(w - m, h - m, -1, -1);
    const cr = Math.round(minDim * 0.045);
    ctx.strokeStyle = 'rgba(148, 226, 255, 0.52)';
    ctx.strokeRect(w / 2 - cr, h / 2 - cr * 0.72, cr * 2, cr * 1.44);
    const fs = Math.max(10, Math.round(minDim * 0.028));
    ctx.font = `500 ${fs}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = 'rgba(225, 244, 255, 0.8)';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left'; ctx.fillText('AUTO   FINE   FLASH', m + Math.round(fs * 0.5), m + Math.round(fs * 0.45));
    ctx.textAlign = 'right'; ctx.fillText('1/60  F2.8', w - m - Math.round(fs * 0.5), m + Math.round(fs * 0.45));
  } else if (style === 'mini-print') {
    const side = Math.round(minDim * 0.042);
    const bot = Math.round(minDim * 0.11);
    ctx.fillStyle = 'rgba(242, 239, 232, 0.96)';
    ctx.fillRect(0, 0, w, side); ctx.fillRect(0, 0, side, h); ctx.fillRect(w - side, 0, side, h); ctx.fillRect(0, h - bot, w, bot);
  } else if (style === 'contact-sheet') {
    const border = Math.round(minDim * 0.055);
    ctx.fillStyle = 'rgba(12, 13, 16, 0.96)';
    ctx.fillRect(0, 0, w, border); ctx.fillRect(0, h - border, w, border);
    ctx.fillRect(0, 0, Math.round(border * 0.4), h); ctx.fillRect(w - Math.round(border * 0.4), 0, Math.round(border * 0.4), h);
    ctx.fillStyle = 'rgba(226, 200, 148, 0.72)';
    const fs = Math.max(9, Math.round(border * 0.42));
    ctx.font = `500 ${fs}px "IBM Plex Mono", monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillText('24A   CCD 2004   400', border, border * 0.52);
    ctx.textAlign = 'right'; ctx.fillText('FRAME 19', w - border, h - border * 0.48);
  } else if (style === 'scrapbook') {
    const border = Math.round(minDim * 0.036);
    ctx.strokeStyle = 'rgba(244, 236, 224, 0.85)';
    ctx.lineWidth = border;
    ctx.strokeRect(border * 0.5, border * 0.5, w - border, h - border);
    ctx.strokeStyle = 'rgba(155, 138, 128, 0.55)';
    ctx.lineWidth = Math.max(1, Math.round(minDim * 0.004));
    ctx.strokeRect(border, border, w - border * 2, h - border * 2);
  }

  ctx.restore();
}
