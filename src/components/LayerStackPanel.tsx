'use client';

import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import type { EffectLayer, LayerBlendMode } from '../editor/types';
import { BLUR_SMEAR_MODES } from '../engine/blurSmearEffects';
import { GEOMETRY_EFFECTS } from '../engine/geometryEffects';
import { LAYER_KIND_TEMPLATES, STARTER_LOOKS } from '../engine/layerStack';
import { EXPERIMENTAL_COLOUR_PALETTES } from '../presets/experimentalPalettes';
import { StudioSlider } from './StudioSlider';

interface LayerStackPanelProps {
  layers: EffectLayer[];
  onAddLayer: (layer: EffectLayer) => void;
  onUpdateLayer: (id: string, patch: Partial<EffectLayer>, commitHistory?: boolean) => void;
  onMoveLayer: (id: string, dir: -1 | 1) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onApplyStarterLook: (lookId: string) => void;
  onCommitHistory: () => void;
}

const BLEND_MODES: LayerBlendMode[] = [
  'normal',
  'screen',
  'multiply',
  'overlay',
  'soft-light',
  'lighten',
];

export function LayerStackPanel({
  layers,
  onAddLayer,
  onUpdateLayer,
  onMoveLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onApplyStarterLook,
  onCommitHistory,
}: LayerStackPanelProps) {
  return (
    <div className="space-y-4">
      {/* Starter Looks A–J */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#cfd6e2]">Combination Starter Looks</span>
          <span className="font-mono text-[9.5px] text-[#667085]">{STARTER_LOOKS.length} looks</span>
        </div>
        <div className="max-h-[188px] space-y-1 overflow-y-auto pr-0.5">
          {STARTER_LOOKS.map((look) => (
            <button
              key={look.id}
              type="button"
              onClick={() => onApplyStarterLook(look.id)}
              className="flex w-full flex-col gap-0 rounded-sm border border-[#1f242e] bg-[#0e1116] px-2.5 py-1.5 text-left transition-colors hover:border-[#94e2ff]/60 hover:bg-[#131a24]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#eef1f5] truncate">{look.name}</span>
                <span className="font-mono text-[9.5px] text-[#94e2ff] shrink-0">{look.code}</span>
              </div>
              <span className="text-[9.5px] leading-tight text-[#667085] truncate">{look.description}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Add Layer Buttons */}
      <div className="space-y-1.5 border-t border-[#1b1f27] pt-3">
        <span className="block text-[11px] font-medium text-[#cfd6e2]">Add Effect Layer</span>
        <div className="flex flex-wrap gap-1">
          {LAYER_KIND_TEMPLATES.map((tpl) => (
            <button
              key={tpl.kind}
              type="button"
              onClick={() => onAddLayer(tpl.defaultLayer())}
              className="flex items-center gap-1 rounded-sm border border-[#232934] bg-[#0e1116] px-2 py-1 text-[10px] text-[#cfd6e2] hover:border-[#94e2ff]/60 hover:text-[#94e2ff]"
            >
              <Plus className="h-3 w-3" />
              {tpl.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Layer Stack */}
      <div className="space-y-2 border-t border-[#1b1f27] pt-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#cfd6e2]">
            Active Stack ({layers.length})
          </span>
          <span className="text-[10px] text-[#667085]">Runs top → bottom</span>
        </div>

        {layers.length === 0 ? (
          <p className="rounded-sm border border-dashed border-[#232934] px-3 py-4 text-center text-[11px] text-[#667085]">
            Pick a Starter Look above or add layers to stack distortions, blur, colour casts, and compression non-destructively.
          </p>
        ) : (
          <div className="space-y-2">
            {layers.map((layer, idx) => (
              <div
                key={layer.id}
                className={`rounded-sm border p-2.5 space-y-2.5 transition-colors ${
                  layer.enabled
                    ? 'border-[#283142] bg-[#0e1218]'
                    : 'border-[#1a1f28] bg-[#0a0c10] opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={layer.enabled}
                      onChange={(e) => onUpdateLayer(layer.id, { enabled: e.target.checked }, true)}
                      className="accent-[#94e2ff] shrink-0"
                    />
                    <span className="truncate text-[11px] font-medium text-[#eef1f5]">
                      {layer.name}
                    </span>
                  </label>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${layer.name} up`}
                      onClick={() => onMoveLayer(layer.id, -1)}
                      className="rounded-sm p-1 text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5] disabled:opacity-25"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === layers.length - 1}
                      aria-label={`Move ${layer.name} down`}
                      onClick={() => onMoveLayer(layer.id, 1)}
                      className="rounded-sm p-1 text-[#98a2b3] hover:bg-[#171b23] hover:text-[#eef1f5] disabled:opacity-25"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Duplicate ${layer.name}`}
                      onClick={() => onDuplicateLayer(layer.id)}
                      className="rounded-sm p-1 text-[#98a2b3] hover:bg-[#171b23] hover:text-[#94e2ff]"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${layer.name}`}
                      onClick={() => onDeleteLayer(layer.id)}
                      className="rounded-sm p-1 text-[#98a2b3] hover:bg-[#231418] hover:text-[#f87171]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Kind-specific quick selector */}
                {layer.kind === 'geometry' && (
                  <select
                    aria-label="Layer geometry mode"
                    value={String(layer.params.effect || 'vertical-stretch')}
                    onChange={(e) => {
                      const found = GEOMETRY_EFFECTS.find((g) => g.id === e.target.value);
                      onUpdateLayer(
                        layer.id,
                        { name: found?.label || layer.name, params: { ...layer.params, effect: e.target.value } },
                        true
                      );
                    }}
                    className="w-full rounded-sm border border-[#232934] bg-[#080a0d] px-2 py-1 text-[11px] text-[#eef1f5]"
                  >
                    {GEOMETRY_EFFECTS.filter((g) => g.id !== 'none').map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                )}

                {layer.kind === 'blur-smear' && (
                  <select
                    aria-label="Layer blur mode"
                    value={String(layer.params.mode || 'soft-diffusion')}
                    onChange={(e) => {
                      const found = BLUR_SMEAR_MODES.find((b) => b.id === e.target.value);
                      onUpdateLayer(
                        layer.id,
                        { name: found?.label || layer.name, params: { ...layer.params, mode: e.target.value } },
                        true
                      );
                    }}
                    className="w-full rounded-sm border border-[#232934] bg-[#080a0d] px-2 py-1 text-[11px] text-[#eef1f5]"
                  >
                    {BLUR_SMEAR_MODES.filter((b) => b.id !== 'none').map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                )}

                {layer.kind === 'experimental-colour' && (
                  <select
                    aria-label="Layer colour palette"
                    value={String(layer.params.paletteId || 'muted-purple')}
                    onChange={(e) => {
                      const found = EXPERIMENTAL_COLOUR_PALETTES.find((p) => p.id === e.target.value);
                      onUpdateLayer(
                        layer.id,
                        { name: found?.name || layer.name, params: { ...layer.params, paletteId: e.target.value } },
                        true
                      );
                    }}
                    className="w-full rounded-sm border border-[#232934] bg-[#080a0d] px-2 py-1 text-[11px] text-[#eef1f5]"
                  >
                    {EXPERIMENTAL_COLOUR_PALETTES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-[#667085] shrink-0">Blend</span>
                  <select
                    aria-label={`Blend mode for ${layer.name}`}
                    value={layer.blendMode}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, { blendMode: e.target.value as LayerBlendMode }, true)
                    }
                    className="flex-1 rounded-sm border border-[#232934] bg-[#080a0d] px-1.5 py-0.5 text-[10px] text-[#cfd6e2]"
                  >
                    {BLEND_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <StudioSlider
                  label="Intensity"
                  value={layer.intensity}
                  min={0}
                  max={100}
                  defaultValue={80}
                  suffix="%"
                  onChange={(v) => onUpdateLayer(layer.id, { intensity: v })}
                  onCommit={onCommitHistory}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
