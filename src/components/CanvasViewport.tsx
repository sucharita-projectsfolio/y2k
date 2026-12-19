'use client';

import { useState, type RefObject } from 'react';
import {
  Camera,
  Columns2,
  Crop,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  Maximize2,
  Redo2,
  RotateCw,
  SlidersHorizontal,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ActiveImageInfo, CompareMode } from '../hooks/useCameraEditor';
import type { TransformState } from '../editor/types';

interface CanvasViewportProps {
  outputCanvasRef: RefObject<HTMLCanvasElement | null>;
  originalCanvasRef: RefObject<HTMLCanvasElement | null>;
  imageInfo: ActiveImageInfo | null;
  renderedDims?: { width: number; height: number } | null;
  activePresetName: string | null;
  activePresetEra?: string;
  compareMode: CompareMode;
  onChangeCompareMode: (mode: CompareMode) => void;
  holdingOriginal: boolean;
  onHoldingOriginal: (holding: boolean) => void;
  splitPosition: number;
  onSplitPositionChange: (pct: number) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onRotate90: () => void;
  onFlipH: () => void;
  onFlipV: () => void;
  isCropActive: boolean;
  onToggleCrop: () => void;
  crop: TransformState['crop'];
  onCropChange: (c: TransformState['crop']) => void;
  onResetCrop: () => void;
  isRendering: boolean;
  onFileDrop: (file: File) => void;
  onTriggerUpload: () => void;
  onLoadDemoFrame: () => void;
}

const CROP_PRESETS: Array<{ label: string; ratio: number | null }> = [
  { label: 'Free', ratio: null },
  { label: '4:3', ratio: 4 / 3 },
  { label: '1:1', ratio: 1 },
  { label: '3:4', ratio: 3 / 4 },
  { label: '16:9', ratio: 16 / 9 },
];

export function CanvasViewport({
  outputCanvasRef,
  originalCanvasRef,
  imageInfo,
  renderedDims,
  activePresetName,
  compareMode,
  onChangeCompareMode,
  holdingOriginal,
  onHoldingOriginal,
  splitPosition,
  onSplitPositionChange,
  zoom,
  onZoomChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onRotate90,
  onFlipH,
  onFlipV,
  isCropActive,
  onToggleCrop,
  crop,
  onCropChange,
  onResetCrop,
  isRendering,
  onFileDrop,
  onTriggerUpload,
  onLoadDemoFrame,
}: CanvasViewportProps) {
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileDrop(file);
  };

  const applyAspectCrop = (ratio: number | null) => {
    if (!imageInfo || ratio === null) {
      onResetCrop();
      return;
    }
    const imgRatio = imageInfo.width / Math.max(1, imageInfo.height);
    if (imgRatio > ratio) {
      const w = ratio / imgRatio;
      onCropChange({ x: (1 - w) / 2, y: 0, w, h: 1 });
    } else {
      const h = imgRatio / ratio;
      onCropChange({ x: 0, y: (1 - h) / 2, w: 1, h });
    }
  };

  return (
    <main
      className="relative flex min-h-0 flex-1 flex-col bg-[#060709]"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      {/* Viewport Toolbar */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-1.5 border-b border-[#1b1f27] bg-[#0a0c10] px-2 sm:gap-2 sm:px-3 overflow-x-auto">
        {/* Undo / Redo / Transforms */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="rounded-sm p-1.5 text-[#98a2b3] transition-colors hover:bg-[#171b23] hover:text-[#eef1f5] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            className="rounded-sm p-1.5 text-[#98a2b3] transition-colors hover:bg-[#171b23] hover:text-[#eef1f5] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px bg-[#1f242e]" aria-hidden="true" />
          <button
            type="button"
            onClick={onRotate90}
            disabled={!imageInfo}
            aria-label="Rotate 90 degrees"
            title="Rotate 90°"
            className="rounded-sm p-1.5 text-[#98a2b3] transition-colors hover:bg-[#171b23] hover:text-[#eef1f5] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onFlipH}
            disabled={!imageInfo}
            aria-label="Flip horizontally"
            title="Flip Horizontal"
            className="rounded-sm p-1.5 text-[#98a2b3] transition-colors hover:bg-[#171b23] hover:text-[#eef1f5] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onFlipV}
            disabled={!imageInfo}
            aria-label="Flip vertically"
            title="Flip Vertical"
            className="rounded-sm p-1.5 text-[#98a2b3] transition-colors hover:bg-[#171b23] hover:text-[#eef1f5] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <FlipVertical2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleCrop}
            disabled={!imageInfo}
            aria-label="Toggle crop ratios"
            title="Crop"
            className={`rounded-sm p-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
              isCropActive
                ? 'bg-[#17212b] text-[#94e2ff]'
                : 'text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5]'
            }`}
          >
            <Crop className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Active Image Metadata (quiet unboxed text) */}
        {imageInfo && (
          <div className="hidden items-center gap-2 text-[11px] font-mono tabular-nums text-[#667085] md:flex whitespace-nowrap shrink-0">
            <span className="max-w-[160px] truncate text-[#98a2b3]">{activePresetName || 'Custom'}</span>
            <span aria-hidden="true">·</span>
            <span>
              {renderedDims ? `${renderedDims.width}×${renderedDims.height}` : `${imageInfo.width}×${imageInfo.height}`}
            </span>
            {isRendering && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#94e2ff]">Rendering</span>
              </>
            )}
          </div>
        )}

        {/* Compare & Zoom */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!imageInfo}
            onPointerDown={() => onHoldingOriginal(true)}
            onPointerUp={() => onHoldingOriginal(false)}
            onPointerLeave={() => onHoldingOriginal(false)}
            aria-label="Hold to preview original"
            title="Press and hold for original"
            className={`flex items-center gap-1 rounded-sm px-2 py-1 text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-30 whitespace-nowrap ${
              holdingOriginal
                ? 'bg-[#17212b] text-[#94e2ff]'
                : 'text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Original</span>
          </button>
          <button
            type="button"
            disabled={!imageInfo}
            onClick={() => onChangeCompareMode(compareMode === 'split' ? 'normal' : 'split')}
            aria-label="Toggle split before and after comparison"
            title="Split Compare"
            className={`rounded-sm p-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
              compareMode === 'split'
                ? 'bg-[#17212b] text-[#94e2ff]'
                : 'text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!imageInfo}
            onClick={() =>
              onChangeCompareMode(compareMode === 'side-by-side' ? 'normal' : 'side-by-side')
            }
            aria-label="Toggle side by side comparison"
            title="Side-by-Side"
            className={`rounded-sm p-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
              compareMode === 'side-by-side'
                ? 'bg-[#17212b] text-[#94e2ff]'
                : 'text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5]'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px bg-[#1f242e]" aria-hidden="true" />
          <button
            type="button"
            disabled={!imageInfo}
            onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.25).toFixed(2))))}
            aria-label="Zoom out"
            className="rounded-sm p-1.5 text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5] disabled:opacity-30"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-9 text-center font-mono text-[11px] tabular-nums text-[#98a2b3]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            disabled={!imageInfo}
            onClick={() => onZoomChange(Math.min(3, Number((zoom + 0.25).toFixed(2))))}
            aria-label="Zoom in"
            className="rounded-sm p-1.5 text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5] disabled:opacity-30"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!imageInfo}
            onClick={() => onZoomChange(1)}
            aria-label="Fit to screen"
            title="Fit to screen"
            className="rounded-sm p-1.5 text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5] disabled:opacity-30"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Optional Crop Ratio Strip */}
      {isCropActive && imageInfo && (
        <div className="flex items-center justify-between gap-3 border-b border-[#1f242e] bg-[#0d1015] px-4 py-2 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="text-[#667085] mr-1">Aspect</span>
            {CROP_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyAspectCrop(p.ratio)}
                className="rounded-sm border border-[#262c37] bg-[#131720] px-2.5 py-1 text-[11px] text-[#cfd6e2] hover:border-[#94e2ff]/60 hover:text-[#94e2ff] whitespace-nowrap"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#667085] shrink-0">
            <span>
              {Math.round(crop.w * 100)}%×{Math.round(crop.h * 100)}%
            </span>
            <button
              type="button"
              onClick={onResetCrop}
              className="text-[#94e2ff] hover:underline"
            >
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Main Canvas Stage */}
      <div className="af-canvas-grid relative flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 md:p-6">
        {!imageInfo ? (
          <div
            className={`flex w-full max-w-lg flex-col items-center justify-center border border-dashed p-8 md:p-12 text-center transition-colors ${
              dragOver
                ? 'border-[#94e2ff] bg-[#111c24]/80'
                : 'border-[#2b3342] bg-[#0b0e13]/90'
            }`}
          >
            <div className="mb-5 flex h-12 w-12 items-center justify-center border border-[#272f3d] bg-[#12161e] text-[#94e2ff]">
              <Camera className="h-6 w-6" />
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#eef1f5] text-balance">
              The Y2K Camera Lab
            </h1>
            <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#98a2b3]">
              Transform modern photos into 2000–2008 digital camera, CCD flash, pocket phone, and early internet images locally in your browser.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onTriggerUpload}
                className="flex items-center gap-2 rounded-sm bg-[#94e2ff] px-5 py-2.5 text-xs font-semibold text-[#07080a] transition-colors hover:bg-[#b5ebff]"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Photograph
              </button>
              <button
                type="button"
                onClick={onLoadDemoFrame}
                className="rounded-sm border border-[#2c3444] bg-[#12161e] px-5 py-2.5 text-xs font-medium text-[#cfd6e2] transition-colors hover:border-[#94e2ff]/60 hover:text-[#eef1f5]"
              >
                Load Demo Frame
              </button>
            </div>
            <p className="mt-5 text-[11px] text-[#667085]">
              JPG, JPEG, PNG, or WebP · 100% private local processing
            </p>
          </div>
        ) : compareMode === 'side-by-side' ? (
          <div className="flex max-h-full w-full items-center justify-center gap-3 overflow-auto">
            <div className="relative flex flex-col items-center gap-1.5">
              <span className="font-mono text-[10px] tracking-wider text-[#98a2b3]">ORIGINAL</span>
              <canvas
                ref={originalCanvasRef}
                data-testid="original-canvas"
                className="max-h-[60vh] max-w-[42vw] object-contain border border-[#1f242e]"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
              />
            </div>
            <div className="relative flex flex-col items-center gap-1.5">
              <span className="font-mono text-[10px] tracking-wider text-[#94e2ff]">
                {activePresetName || 'AFTERFLASH'}
              </span>
              <canvas
                ref={outputCanvasRef}
                data-testid="output-canvas"
                className="max-h-[60vh] max-w-[42vw] object-contain border border-[#2b3444]"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
              />
            </div>
          </div>
        ) : (
          <div
            className="relative inline-flex max-h-full max-w-full items-center justify-center transition-transform duration-150"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
          >
            {/* Processed live output canvas */}
            <canvas
              ref={outputCanvasRef}
              data-testid="output-canvas"
              className="block max-h-[62vh] max-w-full object-contain border border-[#1f242e] shadow-2xl"
              style={{ opacity: holdingOriginal ? 0 : 1 }}
            />

            {/* Original canvas overlay (for split slider or press-and-hold original) */}
            <canvas
              ref={originalCanvasRef}
              data-testid="original-canvas"
              className="pointer-events-none absolute inset-0 h-full w-full object-contain border border-[#1f242e]"
              style={{
                opacity: holdingOriginal || compareMode === 'split' ? 1 : 0,
                clipPath:
                  compareMode === 'split' && !holdingOriginal
                    ? `inset(0 ${100 - splitPosition}% 0 0)`
                    : 'none',
              }}
            />

            {/* Interactive split comparison divider */}
            {compareMode === 'split' && !holdingOriginal && (
              <>
                <div
                  className="pointer-events-none absolute bottom-0 top-0 w-px bg-[#94e2ff]"
                  style={{ left: `${splitPosition}%` }}
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={splitPosition}
                  aria-label="Before and after split position"
                  onChange={(e) => onSplitPositionChange(Number(e.target.value))}
                  className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                />
                <span className="pointer-events-none absolute left-2 top-2 bg-[#07080a]/75 px-2 py-0.5 font-mono text-[10px] text-[#cfd6e2]">
                  BEFORE
                </span>
                <span className="pointer-events-none absolute right-2 top-2 bg-[#07080a]/75 px-2 py-0.5 font-mono text-[10px] text-[#94e2ff]">
                  AFTER
                </span>
              </>
            )}

            {holdingOriginal && (
              <span className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 bg-[#07080a]/85 px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#eef1f5]">
                ORIGINAL
              </span>
            )}
          </div>
        )}

        {/* Drag-and-drop overlay feedback */}
        {dragOver && imageInfo && (
          <div className="pointer-events-none absolute inset-3 flex items-center justify-center border border-dashed border-[#94e2ff] bg-[#07080a]/75 text-sm font-medium text-[#94e2ff]">
            Drop photograph to open in studio
          </div>
        )}
      </div>
    </main>
  );
}
