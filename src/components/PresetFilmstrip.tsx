'use client';

import { Star } from 'lucide-react';
import type { PresetDefinition } from '../editor/types';

interface PresetFilmstripProps {
  presets: PresetDefinition[];
  activePresetId: string | null;
  favoriteIds: string[];
  thumbsMap: Record<string, string>;
  onSelectPreset: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

export function PresetFilmstrip({
  presets,
  activePresetId,
  favoriteIds,
  thumbsMap,
  onSelectPreset,
  onToggleFavorite,
}: PresetFilmstripProps) {
  return (
    <section
      aria-label="Preset filmstrip"
      className="flex h-[118px] shrink-0 items-center border-t border-[#1f242e] bg-[#090b0f] px-3 overflow-x-auto overflow-y-hidden"
    >
      {presets.length === 0 ? (
        <div className="flex w-full items-center justify-center text-xs text-[#667085]">
          No presets match this filter. Try clearing your search or choosing another category.
        </div>
      ) : (
        <div className="flex items-stretch gap-2.5 py-2">
          {presets.map((preset) => {
            const isActive = preset.id === activePresetId;
            const isFav = favoriteIds.includes(preset.id);
            const thumb = thumbsMap[preset.id];
            return (
              <div
                key={preset.id}
                className={`group relative flex w-[122px] shrink-0 flex-col rounded-sm border transition-colors ${
                  isActive
                    ? 'border-[#94e2ff] bg-[#131a24]'
                    : 'border-[#1f242e] bg-[#0e1116] hover:border-[#364052]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className="flex h-full w-full flex-col text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#94e2ff]"
                >
                  <div className="relative h-[66px] w-full overflow-hidden bg-[#12161f]">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={preset.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className="h-full w-full"
                        style={{
                          background: `linear-gradient(135deg, ${preset.swatch.primary} 0%, ${preset.swatch.secondary} 62%, ${preset.swatch.accent} 100%)`,
                        }}
                      />
                    )}
                    <span className="absolute left-1 top-1 bg-[#07080a]/75 px-1 font-mono text-[9px] tabular-nums text-[#cfd6e2]">
                      {String(preset.index).padStart(3, '0')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 px-1.5 py-1.5">
                    <span
                      className={`truncate text-[10.5px] font-medium ${
                        isActive ? 'text-[#94e2ff]' : 'text-[#cfd6e2]'
                      }`}
                    >
                      {preset.name}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(preset.id);
                  }}
                  aria-label={isFav ? `Remove ${preset.name} from favorites` : `Save ${preset.name} to favorites`}
                  className={`absolute right-1 top-1 rounded-sm bg-[#07080a]/75 p-0.5 transition-opacity ${
                    isFav ? 'text-[#c2b2f5] opacity-100' : 'text-[#98a2b3] opacity-0 group-hover:opacity-100 focus:opacity-100'
                  }`}
                >
                  <Star className="h-3 w-3" fill={isFav ? 'currentColor' : 'none'} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
