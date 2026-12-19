import type { PresetCategoryId, PresetDefinition } from '../editor/types';
import { PRESET_CATEGORIES } from './presetCategories';
import { PRESETS_EXPANDED } from './presetsExpanded';
import { PRESETS_EXPERIMENTAL } from './presetsExperimental';
import { PRESETS_PART_A } from './presetsPartA';
import { PRESETS_PART_B } from './presetsPartB';

export const ALL_PRESETS: PresetDefinition[] = [
  ...PRESETS_PART_A,
  ...PRESETS_PART_B,
  ...PRESETS_EXPERIMENTAL,
  ...PRESETS_EXPANDED,
];
export { PRESET_CATEGORIES };

export function getPresetById(id: string | null): PresetDefinition | undefined {
  if (!id) return undefined;
  return ALL_PRESETS.find((p) => p.id === id);
}

export function getPresetsByCategory(category: PresetCategoryId | 'all' | 'favorites'): PresetDefinition[] {
  if (category === 'all' || category === 'favorites') return ALL_PRESETS;
  return ALL_PRESETS.filter((p) => p.category === category);
}
