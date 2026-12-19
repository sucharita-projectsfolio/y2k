'use client';

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import {
  DEFAULT_GEOMETRY,
  type CameraSettings,
  type ExportFormat,
  type ExportOptions,
  type ExportScaleMode,
  type GeometryEffectMode,
  type TransformState,
} from '../editor/types';
import {
  buildExportFilename,
  computeExportDimensions,
  renderFullResolutionExport,
  triggerBlobDownload,
  type ExportResult,
} from '../engine/exportEngine';
import { computeGeometryOutputSize } from '../engine/geometryEffects';
import { formatBytes } from '../utils/imageLoader';
import { StudioSlider } from './StudioSlider';

function estimateOutputBaseDimensions(
  croppedW: number,
  croppedH: number,
  settings: CameraSettings,
  intensity: number
): { width: number; height: number } {
  if (intensity <= 0.1) return { width: croppedW, height: croppedH };
  let curW = croppedW;
  let curH = croppedH;
  if (settings.toggles.geometry) {
    const g = computeGeometryOutputSize(curW, curH, settings.geometry, true);
    curW = g.width;
    curH = g.height;
  }
  if (settings.toggles.layers && settings.layers) {
    for (const layer of settings.layers) {
      if (!layer.enabled || layer.intensity <= 0.5 || layer.kind !== 'geometry') continue;
      const g = computeGeometryOutputSize(
        curW,
        curH,
        {
          ...DEFAULT_GEOMETRY,
          effect: String(layer.params.effect || 'vertical-stretch') as GeometryEffectMode,
          strength: Number(layer.params.strength ?? 55),
          scaleX: Number(layer.params.scaleX ?? 1),
          scaleY: Number(layer.params.scaleY ?? 1),
          repeatCount: Number(layer.params.repeatCount ?? 1),
          panelSpacing: Number(layer.params.panelSpacing ?? 0),
          intensity: layer.intensity,
        },
        true
      );
      curW = g.width;
      curH = g.height;
    }
  }
  return { width: curW, height: curH };
}

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  sourceAsset: { el: HTMLImageElement | HTMLCanvasElement; width: number; height: number } | null;
  imageName: string;
  presetName: string | null;
  transform: TransformState;
  settings: CameraSettings;
  intensity: number;
}

export function ExportModal(props: ExportModalProps) {
  if (!props.open || !props.sourceAsset) return null;
  const rot90 = props.transform.rotation === 90 || props.transform.rotation === 270;
  const croppedW = Math.round(
    (rot90 ? props.sourceAsset.height : props.sourceAsset.width) * props.transform.crop.w
  );
  const croppedH = Math.round(
    (rot90 ? props.sourceAsset.width : props.sourceAsset.height) * props.transform.crop.h
  );
  const est = estimateOutputBaseDimensions(croppedW, croppedH, props.settings, props.intensity);
  const key = `${props.imageName}-${props.presetName ?? 'custom'}-${est.width}x${est.height}`;
  return (
    <ExportModalBody
      key={key}
      onClose={props.onClose}
      sourceAsset={props.sourceAsset}
      imageName={props.imageName}
      presetName={props.presetName}
      transform={props.transform}
      settings={props.settings}
      intensity={props.intensity}
      initialW={est.width}
      initialH={est.height}
    />
  );
}

interface ExportModalBodyProps extends Omit<ExportModalProps, 'open' | 'sourceAsset'> {
  sourceAsset: { el: HTMLImageElement | HTMLCanvasElement; width: number; height: number };
  initialW: number;
  initialH: number;
}

function ExportModalBody({
  onClose,
  sourceAsset,
  imageName,
  presetName,
  transform,
  settings,
  intensity,
  initialW,
  initialH,
}: ExportModalBodyProps) {
  const [options, setOptions] = useState<ExportOptions>(() => ({
    format: 'image/jpeg',
    scaleMode: 'original',
    customWidth: initialW,
    customHeight: initialH,
    lockAspect: true,
    quality: 92,
    transparentBackground: false,
    filename: buildExportFilename(imageName, presetName, 'image/jpeg'),
  }));
  const [previewResult, setPreviewResult] = useState<ExportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Revoke previous preview blob URL on cleanup
  useEffect(() => {
    return () => {
      if (previewResult?.url) URL.revokeObjectURL(previewResult.url);
    };
  }, [previewResult]);

  const aspect = initialW / Math.max(1, initialH);
  const targetDims = computeExportDimensions(initialW, initialH, options);

  const handleBuildExport = async (downloadImmediately: boolean) => {
    setError(null);
    setIsExporting(true);
    setProgress(4);
    try {
      const result = await renderFullResolutionExport(
        sourceAsset.el,
        sourceAsset.width,
        sourceAsset.height,
        transform,
        settings,
        intensity,
        options,
        presetName,
        (pct, label) => {
          setProgress(pct);
          setStatusLabel(label);
        }
      );
      setPreviewResult((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return result;
      });
      if (downloadImmediately) {
        triggerBlobDownload(result.url, result.filename);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed due to browser memory limits.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export photograph"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden border border-[#2a3240] bg-[#0b0e13]">
        <div className="flex items-center justify-between border-b border-[#1f242e] px-5 py-3.5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#eef1f5]">
              Export Photograph
            </h2>
            <p className="text-[11px] text-[#98a2b3]">
              Renders the full pipeline directly from your original image with zero watermarks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="rounded-sm p-1.5 text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 min-h-0 grid-cols-1 md:grid-cols-[1fr_328px]">
          {/* Preview Pane */}
          <div className="af-checkerboard flex flex-col items-center justify-center p-5 gap-3 overflow-auto">
            {previewResult ? (
              <>
                <img
                  src={previewResult.url}
                  alt="Final export preview"
                  className="max-h-[52vh] max-w-full object-contain border border-[#2a3240]"
                />
                <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] tabular-nums text-[#cfd6e2]">
                  <span>{previewResult.filename}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {previewResult.width}×{previewResult.height}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(previewResult.sizeBytes)}</span>
                </div>
                {previewResult.clampedWarning && (
                  <p className="text-xs text-[#f6e05e]">{previewResult.clampedWarning}</p>
                )}
              </>
            ) : (
              <div className="text-center space-y-2 max-w-xs">
                <p className="text-sm text-[#cfd6e2]">
                  Target output: <span className="font-mono tabular-nums text-[#94e2ff]">{targetDims.width}×{targetDims.height} px</span>
                </p>
                <p className="text-xs text-[#667085]">
                  Click Preview Export to inspect the encoded full-resolution file before downloading, or Download directly.
                </p>
                {targetDims.clampedWarning && (
                  <p className="text-xs text-[#f6e05e]">{targetDims.clampedWarning}</p>
                )}
              </div>
            )}

            {isExporting && (
              <div className="w-full max-w-xs space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden bg-[#1a202a]">
                  <div
                    className="h-full bg-[#94e2ff] transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-center font-mono text-[11px] text-[#98a2b3]">
                  {statusLabel} ({progress}%)
                </p>
              </div>
            )}

            {error && <p className="text-xs text-[#f87171]">{error}</p>}
          </div>

          {/* Export Settings */}
          <div className="flex flex-col border-t border-[#1f242e] bg-[#0e1116] p-4 md:border-l md:border-t-0 space-y-4 overflow-y-auto">
            <div className="space-y-1">
              <label htmlFor="export-filename" className="text-xs text-[#98a2b3]">
                Filename
              </label>
              <input
                id="export-filename"
                type="text"
                value={options.filename}
                onChange={(e) => setOptions((p) => ({ ...p, filename: e.target.value }))}
                className="w-full rounded-sm border border-[#232934] bg-[#080a0d] px-2.5 py-1.5 font-mono text-[11px] text-[#eef1f5]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-[#98a2b3]">Format</span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'image/jpeg', label: 'JPG' },
                    { id: 'image/png', label: 'PNG' },
                    { id: 'image/webp', label: 'WebP' },
                  ] as Array<{ id: ExportFormat; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() =>
                      setOptions((p) => ({
                        ...p,
                        format: f.id,
                        filename: buildExportFilename(imageName, presetName, f.id),
                      }))
                    }
                    className={`rounded-sm border py-1.5 text-xs font-medium ${
                      options.format === f.id
                        ? 'border-[#94e2ff] bg-[#16222b] text-[#94e2ff]'
                        : 'border-[#252c38] bg-[#12161e] text-[#98a2b3]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-[#98a2b3]">Resolution</span>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'original', label: 'Original' },
                    { id: '2x', label: '2× Size' },
                    { id: '4x', label: '4× Size' },
                    { id: 'custom', label: 'Custom' },
                  ] as Array<{ id: ExportScaleMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setOptions((p) => ({ ...p, scaleMode: m.id }))}
                    className={`rounded-sm border py-1.5 text-xs ${
                      options.scaleMode === m.id
                        ? 'border-[#94e2ff] bg-[#16222b] text-[#94e2ff]'
                        : 'border-[#252c38] bg-[#12161e] text-[#98a2b3]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {options.scaleMode === 'custom' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label htmlFor="export-width" className="text-[11px] text-[#667085]">
                      Width (px)
                    </label>
                    <input
                      id="export-width"
                      type="number"
                      min={64}
                      max={4096}
                      value={options.customWidth}
                      onChange={(e) => {
                        const w = Math.max(64, Number(e.target.value) || 64);
                        setOptions((p) => ({
                          ...p,
                          customWidth: w,
                          customHeight: p.lockAspect ? Math.round(w / aspect) : p.customHeight,
                        }));
                      }}
                      className="w-full rounded-sm border border-[#232934] bg-[#080a0d] px-2 py-1 font-mono text-xs text-[#eef1f5]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="export-height" className="text-[11px] text-[#667085]">
                      Height (px)
                    </label>
                    <input
                      id="export-height"
                      type="number"
                      min={64}
                      max={4096}
                      value={options.customHeight}
                      onChange={(e) => {
                        const h = Math.max(64, Number(e.target.value) || 64);
                        setOptions((p) => ({
                          ...p,
                          customHeight: h,
                          customWidth: p.lockAspect ? Math.round(h * aspect) : p.customWidth,
                        }));
                      }}
                      className="w-full rounded-sm border border-[#232934] bg-[#080a0d] px-2 py-1 font-mono text-xs text-[#eef1f5]"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-[#98a2b3]">
                  <input
                    type="checkbox"
                    checked={options.lockAspect}
                    onChange={(e) => setOptions((p) => ({ ...p, lockAspect: e.target.checked }))}
                    className="h-3.5 w-3.5 accent-[#94e2ff]"
                  />
                  Lock aspect ratio
                </label>
              </div>
            )}

            {options.format !== 'image/png' && (
              <StudioSlider
                label="Encoding quality"
                value={options.quality}
                min={10}
                max={100}
                defaultValue={92}
                suffix="%"
                onChange={(v) => setOptions((p) => ({ ...p, quality: v }))}
              />
            )}

            {options.format !== 'image/jpeg' && (
              <label className="flex items-center gap-2 text-xs text-[#98a2b3]">
                <input
                  type="checkbox"
                  checked={options.transparentBackground}
                  onChange={(e) =>
                    setOptions((p) => ({ ...p, transparentBackground: e.target.checked }))
                  }
                  className="h-3.5 w-3.5 accent-[#94e2ff]"
                />
                Preserve transparent background
              </label>
            )}

            <div className="mt-auto space-y-2 pt-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleBuildExport(false)}
                className="w-full rounded-sm border border-[#2b3444] bg-[#141820] py-2 text-xs font-medium text-[#eef1f5] hover:border-[#94e2ff]/60 disabled:opacity-40"
              >
                Preview Export
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  if (previewResult) {
                    triggerBlobDownload(previewResult.url, previewResult.filename);
                  } else {
                    void handleBuildExport(true);
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#94e2ff] py-2.5 text-xs font-semibold text-[#07080a] hover:bg-[#b5ebff] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                {isExporting ? 'Rendering...' : 'Download File'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
