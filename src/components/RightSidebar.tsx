'use client';

import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type {
  CameraFrameStyle,
  CameraSettings,
  DateStampColor,
  DateStampPosition,
  EffectLayer,
  LightLeakColor,
  PresetDefinition,
  SamplingMode,
} from '../editor/types';
import { EXPERIMENTAL_COLOUR_PALETTES } from '../presets/experimentalPalettes';
import { BlurSmearPanel } from './BlurSmearPanel';
import { CurveEditor } from './CurveEditor';
import { LayerStackPanel } from './LayerStackPanel';
import { StudioSlider } from './StudioSlider';
import { TransformPanel } from './TransformPanel';

type AdjustTab =
  | 'basic'
  | 'transform'
  | 'blurSmear'
  | 'colour'
  | 'texture'
  | 'optics'
  | 'flash'
  | 'digital'
  | 'layers'
  | 'overlays';

const TABS: Array<{ id: AdjustTab; label: string }> = [
  { id: 'basic', label: 'Basic' },
  { id: 'transform', label: 'Transform' },
  { id: 'blurSmear', label: 'Blur' },
  { id: 'colour', label: 'Colour' },
  { id: 'layers', label: 'Layers' },
  { id: 'texture', label: 'Texture' },
  { id: 'optics', label: 'Optics' },
  { id: 'flash', label: 'Flash' },
  { id: 'digital', label: 'Digital' },
  { id: 'overlays', label: 'Overlays' },
];

interface RightSidebarProps {
  settings: CameraSettings;
  activePreset: PresetDefinition | null;
  intensity: number;
  onIntensityChange: (v: number) => void;
  onUpdateSection: <K extends keyof CameraSettings>(
    section: K,
    patch: Partial<CameraSettings[K]>,
    commitHistory?: boolean
  ) => void;
  onToggleGroup: (group: keyof CameraSettings['toggles']) => void;
  onResetSection: (group: keyof CameraSettings['toggles']) => void;
  onResetAll: () => void;
  onRestoreGeometry: () => void;
  onApplyExperimentalPalette: (paletteId: string) => void;
  onAddLayer: (layer: EffectLayer) => void;
  onUpdateLayer: (id: string, patch: Partial<EffectLayer>, commitHistory?: boolean) => void;
  onMoveLayer: (id: string, dir: -1 | 1) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onApplyStarterLook: (lookId: string) => void;
  onCommitHistory: () => void;
}

export function RightSidebar({
  settings,
  activePreset,
  intensity,
  onIntensityChange,
  onUpdateSection,
  onToggleGroup,
  onResetSection,
  onResetAll,
  onRestoreGeometry,
  onApplyExperimentalPalette,
  onAddLayer,
  onUpdateLayer,
  onMoveLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onApplyStarterLook,
  onCommitHistory,
}: RightSidebarProps) {
  const [activeTab, setActiveTab] = useState<AdjustTab>('basic');
  const toggleKey = (activeTab === 'transform' ? 'geometry' : activeTab) as keyof CameraSettings['toggles'];
  const isGroupEnabled = settings.toggles[toggleKey];

  return (
    <aside className="flex h-full w-full flex-col border-l border-[#1f242e] bg-[#0b0d11] lg:w-[300px] shrink-0">
      {/* Preset Intensity & Identity */}
      <div className="border-b border-[#1f242e] p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-semibold text-[#eef1f5]">
              {activePreset ? activePreset.name : 'Custom Camera Profile'}
            </h2>
            {activePreset && (
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#667085]">
                {activePreset.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onResetAll}
            title="Reset all settings"
            aria-label="Reset all settings"
            className="rounded-sm border border-[#262c37] p-1.5 text-[#98a2b3] transition-colors hover:border-[#94e2ff]/50 hover:text-[#94e2ff] shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <StudioSlider
          label="Preset intensity"
          value={intensity}
          min={0}
          max={100}
          defaultValue={activePreset?.defaultIntensity ?? 100}
          suffix="%"
          onChange={onIntensityChange}
          onCommit={onCommitHistory}
        />
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap border-b border-[#1f242e] bg-[#090b0f] px-1 pt-0.5" role="tablist">
        {TABS.map((t) => {
          const tKey = (t.id === 'transform' ? 'geometry' : t.id) as keyof CameraSettings['toggles'];
          const enabled = settings.toggles[tKey];
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.id)}
              className={`border-b-2 px-2 py-2 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#94e2ff] text-[#eef1f5]'
                  : enabled
                    ? 'border-transparent text-[#98a2b3] hover:text-[#eef1f5]'
                    : 'border-transparent text-[#4f5666] line-through'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Active Panel Group Enable Toggle + Section Reset */}
      <div className="flex items-center justify-between border-b border-[#181c24] px-3.5 py-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-[#cfd6e2]">
          <input
            type="checkbox"
            checked={isGroupEnabled}
            onChange={() => onToggleGroup(toggleKey)}
            className="h-3.5 w-3.5 rounded-sm accent-[#94e2ff]"
          />
          <span>Enable {TABS.find((t) => t.id === activeTab)?.label}</span>
        </label>
        <button
          type="button"
          onClick={() => (activeTab === 'transform' ? onRestoreGeometry() : onResetSection(toggleKey))}
          className="text-[11px] text-[#667085] transition-colors hover:text-[#94e2ff]"
        >
          Reset group
        </button>
      </div>

      {/* Sliders Area */}
      <div
        className={`flex-1 overflow-y-auto p-3.5 space-y-3.5 transition-opacity ${
          isGroupEnabled ? 'opacity-100' : 'opacity-45'
        }`}
      >
        {activeTab === 'basic' && (
          <>
            <StudioSlider label="Exposure" value={settings.basic.exposure} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { exposure: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Brightness" value={settings.basic.brightness} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { brightness: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Contrast" value={settings.basic.contrast} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { contrast: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Saturation" value={settings.basic.saturation} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { saturation: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Temperature" value={settings.basic.temperature} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { temperature: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Tint" value={settings.basic.tint} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { tint: v })} onCommit={onCommitHistory} />
            <div className="border-t border-[#1b1f27] pt-3 space-y-3.5">
              <StudioSlider label="Highlights" value={settings.basic.highlights} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { highlights: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Shadows" value={settings.basic.shadows} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { shadows: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Blacks" value={settings.basic.blacks} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { blacks: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Whites" value={settings.basic.whites} min={-100} max={100} onChange={(v) => onUpdateSection('basic', { whites: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Fade" value={settings.basic.fade} min={0} max={100} onChange={(v) => onUpdateSection('basic', { fade: v })} onCommit={onCommitHistory} />
            </div>
            <div className="border-t border-[#1b1f27] pt-3 space-y-3.5">
              <StudioSlider label="Dynamic range compress" value={settings.basic.dynamicRangeCompress} min={0} max={100} onChange={(v) => onUpdateSection('basic', { dynamicRangeCompress: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Highlight clipping" value={settings.basic.highlightClip} min={0} max={100} onChange={(v) => onUpdateSection('basic', { highlightClip: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Shadow crushing" value={settings.basic.shadowCrush} min={0} max={100} onChange={(v) => onUpdateSection('basic', { shadowCrush: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Uneven exposure" value={settings.basic.unevenExposure} min={0} max={100} onChange={(v) => onUpdateSection('basic', { unevenExposure: v })} onCommit={onCommitHistory} />
            </div>
          </>
        )}

        {activeTab === 'texture' && (
          <>
            <StudioSlider label="Grain amount" value={settings.texture.grainAmount} min={0} max={100} onChange={(v) => onUpdateSection('texture', { grainAmount: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Grain size" value={settings.texture.grainSize} min={1} max={4} step={1} defaultValue={1} onChange={(v) => onUpdateSection('texture', { grainSize: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Colour noise" value={settings.texture.colorNoise} min={0} max={100} onChange={(v) => onUpdateSection('texture', { colorNoise: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Low-light noise boost" value={settings.texture.lowLightBoost} min={0} max={100} defaultValue={20} onChange={(v) => onUpdateSection('texture', { lowLightBoost: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Vertical CCD smear" value={settings.texture.verticalSmear} min={0} max={100} onChange={(v) => onUpdateSection('texture', { verticalSmear: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Hot / dead pixels" value={settings.texture.deadPixels} min={0} max={100} onChange={(v) => onUpdateSection('texture', { deadPixels: v })} onCommit={onCommitHistory} />
            <div className="border-t border-[#1b1f27] pt-3 space-y-3.5">
              <StudioSlider label="Sharpness" value={settings.texture.sharpness} min={0} max={100} onChange={(v) => onUpdateSection('texture', { sharpness: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Softness" value={settings.texture.softness} min={0} max={100} onChange={(v) => onUpdateSection('texture', { softness: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Blur" value={settings.texture.blur} min={0} max={100} onChange={(v) => onUpdateSection('texture', { blur: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Pixel size" value={settings.texture.pixelSize} min={1} max={16} step={1} defaultValue={1} onChange={(v) => onUpdateSection('texture', { pixelSize: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Virtual sensor width" value={settings.texture.virtualResolution} min={0} max={1280} step={20} defaultValue={0} suffix={settings.texture.virtualResolution === 0 ? '' : 'px'} onChange={(v) => onUpdateSection('texture', { virtualResolution: v })} onCommit={onCommitHistory} />
              <div className="space-y-1.5">
                <span className="text-xs text-[#98a2b3]">Scaling mode</span>
                <div className="grid grid-cols-3 gap-1">
                  {(['nearest', 'bilinear', 'bicubic'] as SamplingMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSection('texture', { samplingMode: mode }, true)}
                      className={`rounded-sm border py-1.5 text-[11px] capitalize transition-colors ${
                        settings.texture.samplingMode === mode
                          ? 'border-[#94e2ff] bg-[#16222b] text-[#94e2ff]'
                          : 'border-[#232934] bg-[#0e1116] text-[#98a2b3] hover:text-[#eef1f5]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'optics' && (
          <>
            <StudioSlider label="Bloom" value={settings.optics.bloom} min={0} max={100} onChange={(v) => onUpdateSection('optics', { bloom: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Halation" value={settings.optics.halation} min={0} max={100} onChange={(v) => onUpdateSection('optics', { halation: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Vignette" value={settings.optics.vignette} min={0} max={100} onChange={(v) => onUpdateSection('optics', { vignette: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Chromatic aberration" value={settings.optics.chromaticAberration} min={0} max={100} onChange={(v) => onUpdateSection('optics', { chromaticAberration: v })} onCommit={onCommitHistory} />
            <StudioSlider label="RGB shift" value={settings.optics.rgbShift} min={0} max={100} onChange={(v) => onUpdateSection('optics', { rgbShift: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Lens haze" value={settings.optics.lensHaze} min={0} max={100} onChange={(v) => onUpdateSection('optics', { lensHaze: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Lens fog" value={settings.optics.lensFog} min={0} max={100} onChange={(v) => onUpdateSection('optics', { lensFog: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Lens distortion" value={settings.optics.lensDistortion} min={-50} max={50} onChange={(v) => onUpdateSection('optics', { lensDistortion: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Motion blur" value={settings.optics.motionBlur} min={0} max={100} onChange={(v) => onUpdateSection('optics', { motionBlur: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Shutter shake" value={settings.optics.shutterShake} min={0} max={100} onChange={(v) => onUpdateSection('optics', { shutterShake: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Edge ringing" value={settings.optics.edgeRinging} min={0} max={100} onChange={(v) => onUpdateSection('optics', { edgeRinging: v })} onCommit={onCommitHistory} />
            <div className="border-t border-[#1b1f27] pt-3 space-y-2.5">
              <StudioSlider label="Light leak" value={settings.optics.lightLeak} min={0} max={100} onChange={(v) => onUpdateSection('optics', { lightLeak: v })} onCommit={onCommitHistory} />
              <div className="grid grid-cols-5 gap-1">
                {(['purple', 'blue', 'cyan', 'magenta', 'amber'] as LightLeakColor[]).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => onUpdateSection('optics', { lightLeakColor: col }, true)}
                    className={`rounded-sm border py-1 text-[10px] capitalize ${
                      settings.optics.lightLeakColor === col
                        ? 'border-[#94e2ff] bg-[#16222b] text-[#94e2ff]'
                        : 'border-[#232934] bg-[#0e1116] text-[#98a2b3]'
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'flash' && (
          <>
            <StudioSlider label="Flash strength" value={settings.flash.strength} min={0} max={100} onChange={(v) => onUpdateSection('flash', { strength: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Flash hotspot" value={settings.flash.hotspot} min={0} max={100} onChange={(v) => onUpdateSection('flash', { hotspot: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Flash falloff" value={settings.flash.falloff} min={0} max={100} defaultValue={50} onChange={(v) => onUpdateSection('flash', { falloff: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Flash warmth" value={settings.flash.warmth} min={-100} max={100} onChange={(v) => onUpdateSection('flash', { warmth: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Background darkness" value={settings.flash.backgroundDarkness} min={0} max={100} onChange={(v) => onUpdateSection('flash', { backgroundDarkness: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Hard flash shadow" value={settings.flash.hardShadow} min={0} max={100} onChange={(v) => onUpdateSection('flash', { hardShadow: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Skin overexposure" value={settings.flash.skinOverexposure} min={0} max={100} onChange={(v) => onUpdateSection('flash', { skinOverexposure: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Red-eye simulation" value={settings.flash.redEye} min={0} max={100} onChange={(v) => onUpdateSection('flash', { redEye: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Flash ghosting" value={settings.flash.ghosting} min={0} max={100} onChange={(v) => onUpdateSection('flash', { ghosting: v })} onCommit={onCommitHistory} />
          </>
        )}

        {activeTab === 'transform' && (
          <TransformPanel
            geometry={settings.geometry}
            onChange={(patch, commit) => onUpdateSection('geometry', patch, commit)}
            onRestoreGeometry={onRestoreGeometry}
            onCommitHistory={onCommitHistory}
          />
        )}

        {activeTab === 'blurSmear' && (
          <BlurSmearPanel
            blurSmear={settings.blurSmear}
            onChange={(patch, commit) => onUpdateSection('blurSmear', patch, commit)}
            onCommitHistory={onCommitHistory}
          />
        )}

        {activeTab === 'layers' && (
          <LayerStackPanel
            layers={settings.layers}
            onAddLayer={onAddLayer}
            onUpdateLayer={onUpdateLayer}
            onMoveLayer={onMoveLayer}
            onDuplicateLayer={onDuplicateLayer}
            onDeleteLayer={onDeleteLayer}
            onApplyStarterLook={onApplyStarterLook}
            onCommitHistory={onCommitHistory}
          />
        )}

        {activeTab === 'colour' && (
          <>
            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-[#cfd6e2]">
                Experimental Colour Palettes (20)
              </span>
              <div className="grid grid-cols-2 gap-1 max-h-[146px] overflow-y-auto pr-0.5">
                {EXPERIMENTAL_COLOUR_PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => onApplyExperimentalPalette(pal.id)}
                    className="flex items-center gap-1.5 rounded-sm border border-[#1f242e] bg-[#0e1116] px-2 py-1 text-left hover:border-[#94e2ff]/60"
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-[2px] border border-white/10"
                      style={{
                        background: `linear-gradient(135deg, ${pal.swatch[0]} 0%, ${pal.swatch[1]} 55%, ${pal.swatch[2]} 100%)`,
                      }}
                    />
                    <span className="truncate text-[10px] text-[#cfd6e2]">{pal.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="border-t border-[#1b1f27] pt-3">
              <CurveEditor
                points={settings.colour.curveMaster}
                onChange={(curveMaster) => onUpdateSection('colour', { curveMaster })}
                onCommit={onCommitHistory}
              />
            </div>
            <div className="border-t border-[#1b1f27] pt-3 space-y-3.5">
              <StudioSlider label="Red channel" value={settings.colour.redChannel} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { redChannel: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Green channel" value={settings.colour.greenChannel} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { greenChannel: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Blue channel" value={settings.colour.blueChannel} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { blueChannel: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Green / Magenta cast" value={settings.colour.greenMagentaCast} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { greenMagentaCast: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Cyan shadows" value={settings.colour.cyanShadowCast} min={0} max={100} onChange={(v) => onUpdateSection('colour', { cyanShadowCast: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Purple highlights" value={settings.colour.purpleHighlightCast} min={0} max={100} onChange={(v) => onUpdateSection('colour', { purpleHighlightCast: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Colour depth (bits)" value={settings.colour.colorDepthBits} min={2} max={8} step={1} defaultValue={8} onChange={(v) => onUpdateSection('colour', { colorDepthBits: v })} onCommit={onCommitHistory} />
            </div>
            <div className="border-t border-[#1b1f27] pt-3 space-y-3.5">
              <StudioSlider label="Shadow tint R" value={settings.colour.shadowTintR} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { shadowTintR: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Shadow tint G" value={settings.colour.shadowTintG} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { shadowTintG: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Shadow tint B" value={settings.colour.shadowTintB} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { shadowTintB: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Highlight tint R" value={settings.colour.highlightTintR} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { highlightTintR: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Highlight tint G" value={settings.colour.highlightTintG} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { highlightTintG: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Highlight tint B" value={settings.colour.highlightTintB} min={-100} max={100} onChange={(v) => onUpdateSection('colour', { highlightTintB: v })} onCommit={onCommitHistory} />
            </div>
          </>
        )}

        {activeTab === 'digital' && (
          <>
            <StudioSlider label="JPEG degradation" value={settings.digital.jpegDegradation} min={0} max={100} onChange={(v) => onUpdateSection('digital', { jpegDegradation: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Compression passes" value={settings.digital.compressionPasses} min={1} max={6} step={1} defaultValue={1} onChange={(v) => onUpdateSection('digital', { compressionPasses: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Chroma subsampling" value={settings.digital.chromaSubsampling} min={0} max={100} onChange={(v) => onUpdateSection('digital', { chromaSubsampling: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Chroma bleeding" value={settings.digital.chromaBleed} min={0} max={100} onChange={(v) => onUpdateSection('digital', { chromaBleed: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Posterization" value={settings.digital.posterize} min={0} max={100} onChange={(v) => onUpdateSection('digital', { posterize: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Colour banding" value={settings.digital.colorBanding} min={0} max={100} onChange={(v) => onUpdateSection('digital', { colorBanding: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Dithering" value={settings.digital.dithering} min={0} max={100} onChange={(v) => onUpdateSection('digital', { dithering: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Pixel stretching" value={settings.digital.pixelStretch} min={0} max={100} onChange={(v) => onUpdateSection('digital', { pixelStretch: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Horizontal displacement" value={settings.digital.horizontalDisplacement ?? 0} min={0} max={100} onChange={(v) => onUpdateSection('digital', { horizontalDisplacement: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Vertical displacement" value={settings.digital.verticalDisplacement ?? 0} min={0} max={100} onChange={(v) => onUpdateSection('digital', { verticalDisplacement: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Channel misalignment" value={settings.digital.channelMisalignment ?? 0} min={0} max={100} onChange={(v) => onUpdateSection('digital', { channelMisalignment: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Uneven compression" value={settings.digital.unevenCompression ?? 0} min={0} max={100} onChange={(v) => onUpdateSection('digital', { unevenCompression: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Scanlines" value={settings.digital.scanlines} min={0} max={100} onChange={(v) => onUpdateSection('digital', { scanlines: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Interlacing" value={settings.digital.interlacing} min={0} max={100} onChange={(v) => onUpdateSection('digital', { interlacing: v })} onCommit={onCommitHistory} />
            <StudioSlider label="CRT shadow mask" value={settings.digital.crtMask} min={0} max={100} onChange={(v) => onUpdateSection('digital', { crtMask: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Digital ghosting" value={settings.digital.ghosting} min={0} max={100} onChange={(v) => onUpdateSection('digital', { ghosting: v })} onCommit={onCommitHistory} />
            <StudioSlider label="LCD ghosting" value={settings.digital.lcdGhosting} min={0} max={100} onChange={(v) => onUpdateSection('digital', { lcdGhosting: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Tape tracking" value={settings.digital.tapeTracking} min={0} max={100} onChange={(v) => onUpdateSection('digital', { tapeTracking: v })} onCommit={onCommitHistory} />
            <StudioSlider label="Broken JPEG slices" value={settings.digital.brokenJpeg} min={0} max={100} onChange={(v) => onUpdateSection('digital', { brokenJpeg: v })} onCommit={onCommitHistory} />
          </>
        )}

        {activeTab === 'overlays' && (
          <div className="space-y-4">
            <label className="flex cursor-pointer items-center justify-between rounded-sm border border-[#1f242e] bg-[#0e1116] px-3 py-2 text-xs text-[#eef1f5]">
              <span>Quartz Date Stamp</span>
              <input
                type="checkbox"
                checked={settings.overlays.dateStampEnabled}
                onChange={(e) => onUpdateSection('overlays', { dateStampEnabled: e.target.checked }, true)}
                className="h-3.5 w-3.5 accent-[#94e2ff]"
              />
            </label>

            {settings.overlays.dateStampEnabled && (
              <div className="space-y-3 border-b border-[#1b1f27] pb-3">
                <div className="space-y-1">
                  <label htmlFor="date-stamp-text" className="text-xs text-[#98a2b3]">
                    Timestamp text
                  </label>
                  <input
                    id="date-stamp-text"
                    type="text"
                    value={settings.overlays.dateStampText}
                    onChange={(e) => onUpdateSection('overlays', { dateStampText: e.target.value })}
                    onBlur={onCommitHistory}
                    className="w-full rounded-sm border border-[#232934] bg-[#0e1116] px-2.5 py-1.5 font-mono text-xs text-[#eef1f5]"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#98a2b3]">Position</span>
                  <div className="grid grid-cols-2 gap-1">
                    {(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as DateStampPosition[]).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => onUpdateSection('overlays', { dateStampPosition: pos }, true)}
                        className={`rounded-sm border py-1 text-[10px] capitalize ${
                          settings.overlays.dateStampPosition === pos
                            ? 'border-[#94e2ff] bg-[#16222b] text-[#94e2ff]'
                            : 'border-[#232934] bg-[#0e1116] text-[#98a2b3]'
                        }`}
                      >
                        {pos.replace('-', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#98a2b3]">Colour</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['orange', 'amber', 'yellow', 'white', 'black', 'cyan'] as DateStampColor[]).map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => onUpdateSection('overlays', { dateStampColor: col }, true)}
                        className={`rounded-sm border py-1 text-[10px] capitalize ${
                          settings.overlays.dateStampColor === col
                            ? 'border-[#94e2ff] bg-[#16222b] text-[#94e2ff]'
                            : 'border-[#232934] bg-[#0e1116] text-[#98a2b3]'
                        }`}
                      >
                        {col}
                      </button>
                    ))}
                  </div>
                </div>
                <StudioSlider
                  label="Stamp size"
                  value={settings.overlays.dateStampSize}
                  min={60}
                  max={160}
                  defaultValue={100}
                  suffix="%"
                  onChange={(v) => onUpdateSection('overlays', { dateStampSize: v })}
                  onCommit={onCommitHistory}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-xs text-[#98a2b3]">Camera / album frame</span>
              <div className="grid grid-cols-2 gap-1">
                {(['none', 'lcd', 'mini-print', 'contact-sheet', 'scrapbook'] as CameraFrameStyle[]).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onUpdateSection('overlays', { frameStyle: style }, true)}
                    className={`rounded-sm border py-1.5 text-[10px] capitalize ${
                      settings.overlays.frameStyle === style
                        ? 'border-[#94e2ff] bg-[#16222b] text-[#94e2ff]'
                        : 'border-[#232934] bg-[#0e1116] text-[#98a2b3]'
                    }`}
                  >
                    {style.replace('-', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#1b1f27] pt-3 space-y-3.5">
              <StudioSlider label="Dust specks" value={settings.overlays.dust} min={0} max={100} onChange={(v) => onUpdateSection('overlays', { dust: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Scratches" value={settings.overlays.scratches} min={0} max={100} onChange={(v) => onUpdateSection('overlays', { scratches: v })} onCommit={onCommitHistory} />
              <StudioSlider label="Lens hair / lint" value={settings.overlays.hairArtifacts} min={0} max={100} onChange={(v) => onUpdateSection('overlays', { hairArtifacts: v })} onCommit={onCommitHistory} />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
