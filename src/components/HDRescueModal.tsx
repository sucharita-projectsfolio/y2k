'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { HDRescueSettings, TransformState } from '../editor/types';
import { runHDRescue } from '../engine/hdRescue';
import { drawTransformedSource } from '../engine/renderPipeline';
import { StudioSlider } from './StudioSlider';

interface HDRescueModalProps {
  open: boolean;
  onClose: () => void;
  sourceAsset: { el: HTMLImageElement | HTMLCanvasElement; width: number; height: number } | null;
  transform: TransformState;
  onApplyEnhanced: (enhancedCanvas: HTMLCanvasElement) => void;
}

export function HDRescueModal({
  open,
  onClose,
  sourceAsset,
  transform,
  onApplyEnhanced,
}: HDRescueModalProps) {
  const [settings, setSettings] = useState<HDRescueSettings>({
    scale: 2,
    denoise: 22,
    sharpen: 32,
    clarity: 24,
    detailBoost: 18,
    blurReduction: 20,
  });
  const [split, setSplit] = useState(50);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const afterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open || !sourceAsset) return;
    let cancelled = false;

    const timer = setTimeout(() => {
      if (cancelled) return;
      setIsProcessing(true);
      try {
        const base = drawTransformedSource(sourceAsset.el, sourceAsset.width, sourceAsset.height, transform, 420);
        const bCtx = base.getContext('2d')!;
        const bImg = bCtx.getImageData(0, 0, base.width, base.height);

        const res = runHDRescue(bImg.data, base.width, base.height, settings, 1680);
        if (cancelled) return;

        if (beforeCanvasRef.current) {
          beforeCanvasRef.current.width = res.width;
          beforeCanvasRef.current.height = res.height;
          const ctx = beforeCanvasRef.current.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(base, 0, 0, res.width, res.height);
          }
        }
        if (afterCanvasRef.current) {
          afterCanvasRef.current.width = res.width;
          afterCanvasRef.current.height = res.height;
          const ctx = afterCanvasRef.current.getContext('2d');
          ctx?.putImageData(new ImageData(new Uint8ClampedArray(res.data), res.width, res.height), 0, 0);
        }
        setStatusNote(
          `Previewing ${settings.scale}× local Lanczos-3 upscale (${sourceAsset.width * settings.scale}×${sourceAsset.height * settings.scale} target)`
        );
        base.width = 0;
        base.height = 0;
      } catch {
        setStatusNote('Preview unavailable due to memory limits.');
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    }, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, sourceAsset, transform, settings]);

  if (!open || !sourceAsset) return null;

  const handleApply = () => {
    setIsProcessing(true);
    setTimeout(() => {
      try {
        const base = drawTransformedSource(sourceAsset.el, sourceAsset.width, sourceAsset.height, transform, 1200);
        const bCtx = base.getContext('2d')!;
        const img = bCtx.getImageData(0, 0, base.width, base.height);
        const res = runHDRescue(img.data, base.width, base.height, settings, 2560);
        const out = document.createElement('canvas');
        out.width = res.width;
        out.height = res.height;
        out.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(res.data), res.width, res.height), 0, 0);
        base.width = 0;
        base.height = 0;
        onApplyEnhanced(out);
        onClose();
      } catch {
        setStatusNote('Failed to apply upscaling. Try 2× scale instead.');
      } finally {
        setIsProcessing(false);
      }
    }, 30);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Natural HD Rescue"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden border border-[#2a3240] bg-[#0b0e13]">
        <div className="flex items-center justify-between border-b border-[#1f242e] px-5 py-3.5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#eef1f5]">
              Natural HD Rescue
            </h2>
            <p className="text-[11px] text-[#98a2b3]">
              Local Lanczos-3 upscaling and gentle edge enhancement. Does not run an AI model or alter facial features.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close HD Rescue"
            className="rounded-sm p-1.5 text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 min-h-0 grid-cols-1 md:grid-cols-[1fr_270px]">
          {/* Split Compare Preview */}
          <div className="af-canvas-grid flex flex-col items-center justify-center p-4 gap-3">
            <div className="relative inline-flex max-h-[55vh] max-w-full overflow-hidden border border-[#1f242e]">
              <canvas ref={afterCanvasRef} className="block max-h-[55vh] max-w-full object-contain" />
              <canvas
                ref={beforeCanvasRef}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              />
              <div
                className="pointer-events-none absolute bottom-0 top-0 w-px bg-[#94e2ff]"
                style={{ left: `${split}%` }}
              />
              <input
                type="range"
                min={0}
                max={100}
                value={split}
                aria-label="HD Rescue comparison split"
                onChange={(e) => setSplit(Number(e.target.value))}
                className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
              />
              <span className="pointer-events-none absolute left-2 top-2 bg-black/75 px-2 py-0.5 font-mono text-[10px] text-[#cfd6e2]">
                ORIGINAL
              </span>
              <span className="pointer-events-none absolute right-2 top-2 bg-black/75 px-2 py-0.5 font-mono text-[10px] text-[#94e2ff]">
                ENHANCED {settings.scale}×
              </span>
            </div>
            <p className="font-mono text-[11px] text-[#667085]">
              {isProcessing ? 'Computing local interpolation...' : statusNote}
            </p>
          </div>

          {/* Controls */}
          <div className="flex flex-col border-t border-[#1f242e] bg-[#0e1116] p-4 md:border-l md:border-t-0 space-y-4 overflow-y-auto">
            <div className="space-y-1.5">
              <span className="text-xs text-[#98a2b3]">Upscale factor</span>
              <div className="grid grid-cols-2 gap-1.5">
                {([2, 4] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSettings((p) => ({ ...p, scale: s }))}
                    className={`rounded-sm border py-2 text-xs font-medium ${
                      settings.scale === s
                        ? 'border-[#94e2ff] bg-[#16222b] text-[#94e2ff]'
                        : 'border-[#252c38] bg-[#12161e] text-[#98a2b3]'
                    }`}
                  >
                    {s}× Upscale
                  </button>
                ))}
              </div>
            </div>

            <StudioSlider label="Gentle denoise" value={settings.denoise} min={0} max={100} defaultValue={22} onChange={(v) => setSettings((p) => ({ ...p, denoise: v }))} />
            <StudioSlider label="Edge sharpen" value={settings.sharpen} min={0} max={100} defaultValue={32} onChange={(v) => setSettings((p) => ({ ...p, sharpen: v }))} />
            <StudioSlider label="Clarity" value={settings.clarity} min={0} max={100} defaultValue={24} onChange={(v) => setSettings((p) => ({ ...p, clarity: v }))} />
            <StudioSlider label="Detail enhancement" value={settings.detailBoost} min={0} max={100} defaultValue={18} onChange={(v) => setSettings((p) => ({ ...p, detailBoost: v }))} />
            <StudioSlider label="Mild blur reduction" value={settings.blurReduction} min={0} max={100} defaultValue={20} onChange={(v) => setSettings((p) => ({ ...p, blurReduction: v }))} />

            <p className="text-[11px] leading-relaxed text-[#667085]">
              Note: Local interpolation sharpens edges cleanly, though missing detail from severely blurred photos cannot always be recovered.
            </p>

            <div className="mt-auto flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-sm border border-[#2a3240] py-2 text-xs font-medium text-[#cfd6e2] hover:bg-[#161a22]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleApply}
                className="flex-1 rounded-sm bg-[#94e2ff] py-2 text-xs font-semibold text-[#07080a] hover:bg-[#b5ebff] disabled:opacity-40"
              >
                {isProcessing ? 'Working...' : 'Apply Rescue'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
