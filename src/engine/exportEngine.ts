import type { CameraSettings, ExportOptions, TransformState } from '../editor/types';
import { drawTransformedSource, processPixelBufferWithGeometry } from './renderPipeline';
import { drawOverlaysOnCanvas } from './textureEffects';

const MAX_EXPORT_DIM = 4096;

export interface ExportResult {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  filename: string;
  sizeBytes: number;
  clampedWarning: string | null;
}

export function computeExportDimensions(
  baseWidth: number,
  baseHeight: number,
  options: ExportOptions
): { width: number; height: number; clampedWarning: string | null } {
  let targetW = baseWidth;
  let targetH = baseHeight;

  if (options.scaleMode === '2x') {
    targetW = baseWidth * 2;
    targetH = baseHeight * 2;
  } else if (options.scaleMode === '4x') {
    targetW = baseWidth * 4;
    targetH = baseHeight * 4;
  } else if (options.scaleMode === 'custom') {
    targetW = Math.max(64, Math.round(options.customWidth || baseWidth));
    targetH = Math.max(64, Math.round(options.customHeight || baseHeight));
  }

  let clampedWarning: string | null = null;
  if (Math.max(targetW, targetH) > MAX_EXPORT_DIM) {
    const ratio = MAX_EXPORT_DIM / Math.max(targetW, targetH);
    targetW = Math.max(64, Math.round(targetW * ratio));
    targetH = Math.max(64, Math.round(targetH * ratio));
    clampedWarning = `Export clamped to ${targetW}×${targetH} px to stay within browser memory limits.`;
  }

  return { width: targetW, height: targetH, clampedWarning };
}

function extensionForFormat(format: ExportOptions['format']): string {
  if (format === 'image/png') return 'png';
  if (format === 'image/webp') return 'webp';
  return 'jpg';
}

export function buildExportFilename(baseName: string, presetName: string | null, format: ExportOptions['format']): string {
  const cleanBase = baseName
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'afterflash';
  const cleanPreset = presetName
    ? presetName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28)
    : 'custom';
  return `${cleanBase}_${cleanPreset}.${extensionForFormat(format)}`;
}

function canvasToBlobAsync(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (!blob) reject(new Error('Could not encode the image. Try lowering the resolution or changing format.'));
          else resolve(blob);
        },
        mime,
        quality
      );
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Browser canvas export failed.'));
    }
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode re-compressed frame.'));
    img.src = src;
  });
}

export async function renderFullResolutionExport(
  source: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  srcWidth: number,
  srcHeight: number,
  transform: TransformState,
  settings: CameraSettings,
  intensity: number,
  options: ExportOptions,
  presetName: string | null,
  onProgress?: (pct: number, label: string) => void
): Promise<ExportResult> {
  onProgress?.(10, 'Preparing full-resolution frame');
  const croppedCanvas = drawTransformedSource(source, srcWidth, srcHeight, transform);
  const { width: outW, height: outH, clampedWarning } = computeExportDimensions(
    croppedCanvas.width,
    croppedCanvas.height,
    options
  );

  await new Promise((r) => setTimeout(r, 16));
  onProgress?.(30, 'Running camera simulation pipeline');

  const procCanvas = document.createElement('canvas');
  const procMax = Math.min(2048, Math.max(croppedCanvas.width, croppedCanvas.height));
  const procScale = procMax / Math.max(1, Math.max(croppedCanvas.width, croppedCanvas.height));
  const procW = Math.max(1, Math.round(croppedCanvas.width * procScale));
  const procH = Math.max(1, Math.round(croppedCanvas.height * procScale));
  procCanvas.width = procW;
  procCanvas.height = procH;

  const pctx = procCanvas.getContext('2d');
  if (!pctx) throw new Error('Unable to create 2D export buffer.');

  if (options.format === 'image/jpeg' || !options.transparentBackground) {
    pctx.fillStyle = '#000000';
    pctx.fillRect(0, 0, procW, procH);
  } else {
    pctx.clearRect(0, 0, procW, procH);
  }
  pctx.imageSmoothingEnabled = true;
  pctx.imageSmoothingQuality = 'high';
  pctx.drawImage(croppedCanvas, 0, 0, procW, procH);
  croppedCanvas.width = 0; croppedCanvas.height = 0;

  const imgData = pctx.getImageData(0, 0, procW, procH);
  const processed = processPixelBufferWithGeometry(imgData.data, procW, procH, settings, { intensity, seed: 2004 });

  await new Promise((r) => setTimeout(r, 16));
  onProgress?.(65, 'Compositing optics and overlays');
  procCanvas.width = processed.width;
  procCanvas.height = processed.height;
  const pctx2 = procCanvas.getContext('2d')!;
  pctx2.putImageData(new ImageData(new Uint8ClampedArray(processed.data), processed.width, processed.height), 0, 0);

  if (settings.toggles.digital && settings.digital.jpegDegradation >= 22) {
    const q = Math.max(0.14, 0.88 - (settings.digital.jpegDegradation / 100) * 0.72);
    const passes = Math.max(1, Math.min(4, Math.round(settings.digital.compressionPasses)));
    for (let pass = 0; pass < passes; pass++) {
      const dataUrl = procCanvas.toDataURL('image/jpeg', q);
      const img = await loadHtmlImage(dataUrl);
      pctx2.clearRect(0, 0, procCanvas.width, procCanvas.height);
      pctx2.drawImage(img, 0, 0, procCanvas.width, procCanvas.height);
    }
  }

  const ratioW = processed.width / Math.max(1, procW);
  const ratioH = processed.height / Math.max(1, procH);
  const finalW = Math.min(MAX_EXPORT_DIM, Math.max(64, Math.round(outW * ratioW)));
  const finalH = Math.min(MAX_EXPORT_DIM, Math.max(64, Math.round(outH * ratioH)));

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = finalW;
  finalCanvas.height = finalH;
  const fctx = finalCanvas.getContext('2d');
  if (!fctx) throw new Error('Memory limit reached while allocating export canvas.');

  if (options.format === 'image/jpeg' || !options.transparentBackground) {
    fctx.fillStyle = '#000000';
    fctx.fillRect(0, 0, finalW, finalH);
  }
  const nearest = settings.toggles.texture && settings.texture.samplingMode === 'nearest' &&
    (settings.texture.virtualResolution > 0 || settings.texture.pixelSize > 1);
  fctx.imageSmoothingEnabled = !nearest;
  fctx.imageSmoothingQuality = 'high';
  fctx.drawImage(procCanvas, 0, 0, finalW, finalH);
  drawOverlaysOnCanvas(fctx, finalW, finalH, settings.overlays, settings.toggles.overlays, 2003);
  procCanvas.width = 0; procCanvas.height = 0;

  onProgress?.(88, 'Encoding downloadable file');
  const blob = await canvasToBlobAsync(finalCanvas, options.format, Math.max(0.1, Math.min(1, options.quality / 100)));
  const url = URL.createObjectURL(blob);
  finalCanvas.width = 0; finalCanvas.height = 0;

  const filename = options.filename.trim()
    ? (options.filename.trim().endsWith(`.${extensionForFormat(options.format)}`)
        ? options.filename.trim()
        : `${options.filename.trim().replace(/\.[^.]+$/, '')}.${extensionForFormat(options.format)}`)
    : buildExportFilename('afterflash-photo', presetName, options.format);

  onProgress?.(100, 'Ready to download');
  return { blob, url, width: finalW, height: finalH, filename, sizeBytes: blob.size, clampedWarning };
}

export function triggerBlobDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => document.body.removeChild(link), 150);
}
