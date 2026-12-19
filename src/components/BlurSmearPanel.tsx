'use client';

import type { BlurSmearAdjustments, BlurSmearMode } from '../editor/types';
import { BLUR_SMEAR_MODES } from '../engine/blurSmearEffects';
import { StudioSlider } from './StudioSlider';

interface BlurSmearPanelProps {
  blurSmear: BlurSmearAdjustments;
  onChange: (patch: Partial<BlurSmearAdjustments>, commitHistory?: boolean) => void;
  onCommitHistory: () => void;
}

export function BlurSmearPanel({
  blurSmear,
  onChange,
  onCommitHistory,
}: BlurSmearPanelProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-[#cfd6e2]">Blur & Smear Mode (20)</span>
        <div className="grid grid-cols-2 gap-1 max-h-[190px] overflow-y-auto pr-0.5">
          {BLUR_SMEAR_MODES.map((m) => {
            const active = blurSmear.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  onChange(
                    {
                      mode: m.id as BlurSmearMode,
                      intensity: m.id === 'none' ? 0 : Math.max(48, blurSmear.intensity),
                    },
                    true
                  )
                }
                className={`rounded-sm border px-2 py-1.5 text-left text-[10.5px] leading-tight transition-colors ${
                  active
                    ? 'border-[#94e2ff] bg-[#14202b] text-[#94e2ff]'
                    : 'border-[#1f242e] bg-[#0e1116] text-[#98a2b3] hover:border-[#364052] hover:text-[#eef1f5]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 border-t border-[#1b1f27] pt-3">
        <StudioSlider
          label="Intensity"
          value={blurSmear.intensity}
          min={0}
          max={100}
          defaultValue={0}
          suffix="%"
          onChange={(v) => onChange({ intensity: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Radius"
          value={blurSmear.radius}
          min={0}
          max={100}
          defaultValue={36}
          suffix="%"
          onChange={(v) => onChange({ radius: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Direction angle"
          value={blurSmear.direction}
          min={0}
          max={360}
          defaultValue={0}
          suffix="°"
          onChange={(v) => onChange({ direction: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Trail / ghost offset"
          value={blurSmear.offset}
          min={0}
          max={100}
          defaultValue={28}
          suffix="%"
          onChange={(v) => onChange({ offset: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Blend strength"
          value={blurSmear.blend}
          min={0}
          max={100}
          defaultValue={80}
          suffix="%"
          onChange={(v) => onChange({ blend: v })}
          onCommit={onCommitHistory}
        />
      </div>
    </div>
  );
}
