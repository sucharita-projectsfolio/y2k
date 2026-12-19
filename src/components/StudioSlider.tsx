'use client';

import { RotateCcw } from 'lucide-react';

interface StudioSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  suffix?: string;
  onChange: (value: number) => void;
  onCommit?: () => void;
}

export function StudioSlider({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue = 0,
  suffix = '',
  onChange,
  onCommit,
}: StudioSliderProps) {
  const isModified = Math.abs(value - defaultValue) > 0.01;
  const pct = ((value - min) / Math.max(1e-5, max - min)) * 100;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={isModified ? 'text-[#eef1f5]' : 'text-[#98a2b3]'}>{label}</span>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[11px] tabular-nums text-[#cfd6e2]">
            {value > 0 && min < 0 ? `+${value}` : value}
            {suffix}
          </span>
          {isModified && (
            <button
              type="button"
              onClick={() => {
                onChange(defaultValue);
                onCommit?.();
              }}
              aria-label={`Reset ${label}`}
              title={`Reset ${label}`}
              className="rounded p-0.5 text-[#667085] transition-colors hover:text-[#94e2ff]"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      <div className="relative flex items-center">
        <div className="pointer-events-none absolute left-0 right-0 h-[2px] rounded bg-[#222731]">
          <div
            className="h-full rounded bg-[#94e2ff]/80"
            style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          onChange={(e) => onChange(Number(e.target.value))}
          onMouseUp={onCommit}
          onTouchEnd={onCommit}
          onDoubleClick={() => {
            onChange(defaultValue);
            onCommit?.();
          }}
          className="af-slider relative z-10"
        />
      </div>
    </div>
  );
}
