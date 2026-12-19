'use client';

import { RotateCcw } from 'lucide-react';
import type { GeometryAdjustments, GeometryEffectMode, MirrorMode } from '../editor/types';
import { GEOMETRY_EFFECTS, MIRROR_MODES } from '../engine/geometryEffects';
import { StudioSlider } from './StudioSlider';

interface TransformPanelProps {
  geometry: GeometryAdjustments;
  onChange: (patch: Partial<GeometryAdjustments>, commitHistory?: boolean) => void;
  onRestoreGeometry: () => void;
  onCommitHistory: () => void;
}

const ASPECT_QUICK: Array<{ label: string; sx: number; sy: number }> = [
  { label: '1:1 Orig', sx: 1, sy: 1 },
  { label: 'Tall 0.85×1.25', sx: 0.85, sy: 1.25 },
  { label: 'Extreme Tall', sx: 0.72, sy: 1.48 },
  { label: 'Wide 1.35×0.9', sx: 1.35, sy: 0.9 },
  { label: 'Narrow 0.65×1', sx: 0.65, sy: 1 },
];

export function TransformPanel({
  geometry,
  onChange,
  onRestoreGeometry,
  onCommitHistory,
}: TransformPanelProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#cfd6e2]">Geometric Effect</span>
        <button
          type="button"
          onClick={onRestoreGeometry}
          className="flex items-center gap-1 rounded-sm border border-[#262c37] px-2 py-1 text-[10px] text-[#94e2ff] hover:border-[#94e2ff]/60"
        >
          <RotateCcw className="h-3 w-3" />
          Restore Geometry
        </button>
      </div>

      {/* 20 Geometric Effects Grid */}
      <div className="grid grid-cols-2 gap-1 max-h-[168px] overflow-y-auto pr-0.5">
        {GEOMETRY_EFFECTS.map((eff) => {
          const active = geometry.effect === eff.id;
          return (
            <button
              key={eff.id}
              type="button"
              title={eff.shortDesc}
              onClick={() => onChange({ effect: eff.id as GeometryEffectMode, strength: eff.id === 'none' ? 0 : Math.max(40, geometry.strength) }, true)}
              className={`rounded-sm border px-2 py-1.5 text-left text-[10.5px] leading-tight transition-colors ${
                active
                  ? 'border-[#94e2ff] bg-[#14202b] text-[#94e2ff]'
                  : 'border-[#1f242e] bg-[#0e1116] text-[#98a2b3] hover:border-[#364052] hover:text-[#eef1f5]'
              }`}
            >
              {eff.label}
            </button>
          );
        })}
      </div>

      {/* Quick Aspect Ratio Proportions */}
      <div className="space-y-1.5 border-t border-[#1b1f27] pt-3">
        <span className="block text-[11px] text-[#98a2b3]">Proportion presets</span>
        <div className="flex flex-wrap gap-1">
          {ASPECT_QUICK.map((ap) => (
            <button
              key={ap.label}
              type="button"
              onClick={() => onChange({ scaleX: ap.sx, scaleY: ap.sy }, true)}
              className="rounded-sm border border-[#232934] bg-[#0e1116] px-2 py-1 text-[10px] text-[#cfd6e2] hover:border-[#94e2ff]/60 hover:text-[#94e2ff]"
            >
              {ap.label}
            </button>
          ))}
        </div>
      </div>

      {/* Core Intensity & Scales */}
      <div className="space-y-3 border-t border-[#1b1f27] pt-3">
        <StudioSlider
          label="Effect intensity"
          value={geometry.intensity}
          min={0}
          max={100}
          defaultValue={100}
          suffix="%"
          onChange={(v) => onChange({ intensity: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Distortion strength"
          value={geometry.strength}
          min={0}
          max={100}
          defaultValue={0}
          suffix="%"
          onChange={(v) => onChange({ strength: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Width scale"
          value={Math.round(geometry.scaleX * 100)}
          min={40}
          max={220}
          defaultValue={100}
          suffix="%"
          onChange={(v) => onChange({ scaleX: v / 100 })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Height scale"
          value={Math.round(geometry.scaleY * 100)}
          min={40}
          max={240}
          defaultValue={100}
          suffix="%"
          onChange={(v) => onChange({ scaleY: v / 100 })}
          onCommit={onCommitHistory}
        />
        <label className="flex items-center gap-2 text-[11px] text-[#cfd6e2] cursor-pointer">
          <input
            type="checkbox"
            checked={geometry.resizeCanvas}
            onChange={(e) => onChange({ resizeCanvas: e.target.checked }, true)}
            className="accent-[#94e2ff]"
          />
          Resize output frame proportions
        </label>
      </div>

      {/* Repeat & Mirror */}
      <div className="space-y-3 border-t border-[#1b1f27] pt-3">
        <StudioSlider
          label="Repeat count"
          value={geometry.repeatCount}
          min={1}
          max={4}
          step={1}
          defaultValue={1}
          suffix="×"
          onChange={(v) => onChange({ repeatCount: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Panel spacing"
          value={geometry.panelSpacing}
          min={0}
          max={40}
          defaultValue={0}
          onChange={(v) => onChange({ panelSpacing: v })}
          onCommit={onCommitHistory}
        />
        <div className="space-y-1">
          <span className="text-[11px] text-[#98a2b3]">Mirror mode</span>
          <div className="grid grid-cols-5 gap-1">
            {MIRROR_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange({ mirrorMode: m.id as MirrorMode }, true)}
                className={`rounded-sm border py-1 text-[9.5px] ${
                  geometry.mirrorMode === m.id
                    ? 'border-[#94e2ff] bg-[#14202b] text-[#94e2ff]'
                    : 'border-[#1f242e] bg-[#0e1116] text-[#98a2b3]'
                }`}
              >
                {m.label.slice(0, 4)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Perspective, Skew, Rotation, Position & Crop Margin */}
      <div className="space-y-3 border-t border-[#1b1f27] pt-3">
        <StudioSlider
          label="Rotation angle"
          value={geometry.angle}
          min={-45}
          max={45}
          defaultValue={0}
          suffix="°"
          onChange={(v) => onChange({ angle: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Perspective"
          value={geometry.perspective}
          min={-100}
          max={100}
          defaultValue={0}
          onChange={(v) => onChange({ perspective: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Horizontal skew"
          value={geometry.skewX}
          min={-40}
          max={40}
          defaultValue={0}
          suffix="°"
          onChange={(v) => onChange({ skewX: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Vertical skew"
          value={geometry.skewY}
          min={-40}
          max={40}
          defaultValue={0}
          suffix="°"
          onChange={(v) => onChange({ skewY: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Horizontal offset"
          value={geometry.offsetX}
          min={-60}
          max={60}
          defaultValue={0}
          suffix="%"
          onChange={(v) => onChange({ offsetX: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Vertical offset"
          value={geometry.offsetY}
          min={-60}
          max={60}
          defaultValue={0}
          suffix="%"
          onChange={(v) => onChange({ offsetY: v })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Center X"
          value={Math.round(geometry.centerX * 100)}
          min={0}
          max={100}
          defaultValue={50}
          suffix="%"
          onChange={(v) => onChange({ centerX: v / 100 })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Center Y"
          value={Math.round(geometry.centerY * 100)}
          min={0}
          max={100}
          defaultValue={45}
          suffix="%"
          onChange={(v) => onChange({ centerY: v / 100 })}
          onCommit={onCommitHistory}
        />
        <StudioSlider
          label="Crop zoom margin"
          value={geometry.cropMargin}
          min={0}
          max={45}
          defaultValue={0}
          suffix="%"
          onChange={(v) => onChange({ cropMargin: v })}
          onCommit={onCommitHistory}
        />
      </div>

      {/* Selective Region Mask */}
      <div className="space-y-2.5 border-t border-[#1b1f27] pt-3">
        <label className="flex items-center gap-2 text-[11px] text-[#cfd6e2] cursor-pointer">
          <input
            type="checkbox"
            checked={geometry.regionEnabled}
            onChange={(e) => onChange({ regionEnabled: e.target.checked }, true)}
            className="accent-[#94e2ff]"
          />
          Apply distortion to selected region only
        </label>
        {geometry.regionEnabled && (
          <div className="space-y-2.5 pl-1 border-l border-[#232934]">
            <StudioSlider
              label="Region top"
              value={Math.round(geometry.regionTop * 100)}
              min={0}
              max={85}
              defaultValue={12}
              suffix="%"
              onChange={(v) => onChange({ regionTop: v / 100 })}
              onCommit={onCommitHistory}
            />
            <StudioSlider
              label="Region bottom"
              value={Math.round(geometry.regionBottom * 100)}
              min={15}
              max={100}
              defaultValue={88}
              suffix="%"
              onChange={(v) => onChange({ regionBottom: v / 100 })}
              onCommit={onCommitHistory}
            />
            <StudioSlider
              label="Region left"
              value={Math.round(geometry.regionLeft * 100)}
              min={0}
              max={85}
              defaultValue={15}
              suffix="%"
              onChange={(v) => onChange({ regionLeft: v / 100 })}
              onCommit={onCommitHistory}
            />
            <StudioSlider
              label="Region right"
              value={Math.round(geometry.regionRight * 100)}
              min={15}
              max={100}
              defaultValue={85}
              suffix="%"
              onChange={(v) => onChange({ regionRight: v / 100 })}
              onCommit={onCommitHistory}
            />
          </div>
        )}
      </div>
    </div>
  );
}
