'use client';

import { useState } from 'react';
import {
  Bookmark,
  Check,
  Clock,
  Pencil,
  Search,
  Shuffle,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  PresetCategoryId,
  PresetCategoryMeta,
  RecentEdit,
  SavedRecipe,
} from '../editor/types';

interface LeftSidebarProps {
  categories: PresetCategoryMeta[];
  activeCategory: PresetCategoryId | 'all' | 'favorites';
  onSelectCategory: (cat: PresetCategoryId | 'all' | 'favorites') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  favoriteIds: string[];
  allPresetsCount: number;
  savedRecipes: SavedRecipe[];
  recentEdits: RecentEdit[];
  onSaveRecipe: (name: string) => void;
  onLoadRecipe: (recipe: SavedRecipe) => void;
  onRenameRecipe: (id: string, name: string) => void;
  onDeleteRecipe: (id: string) => void;
  onApplyPreset: (id: string) => void;
  onTriggerUpload: () => void;
  onLoadDemoFrame: () => void;
  onRandomize: () => void;
  hasImage: boolean;
}

type LeftTab = 'presets' | 'recipes' | 'history';

export function LeftSidebar({
  categories,
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  favoriteIds,
  allPresetsCount,
  savedRecipes,
  recentEdits,
  onSaveRecipe,
  onLoadRecipe,
  onRenameRecipe,
  onDeleteRecipe,
  onApplyPreset,
  onTriggerUpload,
  onLoadDemoFrame,
  onRandomize,
  hasImage,
}: LeftSidebarProps) {
  const [tab, setTab] = useState<LeftTab>('presets');
  const [recipeName, setRecipeName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const handleSave = () => {
    const name = recipeName.trim();
    if (!name) return;
    onSaveRecipe(name);
    setRecipeName('');
  };

  return (
    <aside className="flex h-full w-full flex-col border-r border-[#1f242e] bg-[#0b0d11] lg:w-[264px] shrink-0">
      {/* Upload & Quick Action Bar */}
      <div className="space-y-2 border-b border-[#1f242e] p-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-[#2b3240] bg-[#141820] px-3 py-2 text-xs font-medium text-[#eef1f5] transition-colors hover:border-[#94e2ff]/60 hover:text-[#94e2ff]"
          >
            <Upload className="h-3.5 w-3.5" />
            {hasImage ? 'Replace' : 'Upload'}
          </button>
          <button
            type="button"
            onClick={onRandomize}
            disabled={!hasImage}
            aria-label="Randomize camera effect combination"
            title="Randomize look"
            className="flex items-center justify-center rounded-sm border border-[#2b3240] bg-[#141820] px-2.5 py-2 text-xs text-[#98a2b3] transition-colors hover:border-[#c2b2f5]/60 hover:text-[#c2b2f5] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Shuffle className="h-3.5 w-3.5" />
          </button>
        </div>
        {!hasImage && (
          <button
            type="button"
            onClick={onLoadDemoFrame}
            className="w-full rounded-sm border border-[#1f242e] bg-[#0e1116] py-1.5 text-[11px] font-medium text-[#94e2ff] transition-colors hover:bg-[#141922]"
          >
            Load Demo Frame
          </button>
        )}
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-3 border-b border-[#1f242e] text-[11px] font-medium" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'presets'}
          onClick={() => setTab('presets')}
          className={`flex items-center justify-center gap-1 py-2.5 transition-colors border-b-2 ${
            tab === 'presets'
              ? 'border-[#94e2ff] text-[#eef1f5]'
              : 'border-transparent text-[#667085] hover:text-[#cfd6e2]'
          }`}
        >
          Categories
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'recipes'}
          onClick={() => setTab('recipes')}
          className={`flex items-center justify-center gap-1 py-2.5 transition-colors border-b-2 ${
            tab === 'recipes'
              ? 'border-[#94e2ff] text-[#eef1f5]'
              : 'border-transparent text-[#667085] hover:text-[#cfd6e2]'
          }`}
        >
          <Bookmark className="h-3 w-3" />
          Recipes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
          className={`flex items-center justify-center gap-1 py-2.5 transition-colors border-b-2 ${
            tab === 'history'
              ? 'border-[#94e2ff] text-[#eef1f5]'
              : 'border-transparent text-[#667085] hover:text-[#cfd6e2]'
          }`}
        >
          <Clock className="h-3 w-3" />
          Recent
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto">
        {tab === 'presets' && (
          <div className="p-2.5 space-y-2">
            {/* Search Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={`Search ${allPresetsCount} presets...`}
                aria-label="Search presets"
                className="w-full rounded-sm border border-[#1f242e] bg-[#0e1116] py-1.5 pl-8 pr-7 text-xs text-[#eef1f5] placeholder-[#667085] focus:border-[#94e2ff]/60 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#eef1f5]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* All & Favorites */}
            <div className="space-y-0.5 pb-1 border-b border-[#1b1f27]">
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className={`flex w-full items-center justify-between rounded-sm px-2.5 py-2 text-left text-xs transition-colors ${
                  activeCategory === 'all'
                    ? 'bg-[#17212b] text-[#94e2ff]'
                    : 'text-[#cfd6e2] hover:bg-[#14171e]'
                }`}
              >
                <span>All Presets</span>
                <span className="font-mono text-[11px] tabular-nums text-[#667085]">
                  {allPresetsCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onSelectCategory('favorites')}
                className={`flex w-full items-center justify-between rounded-sm px-2.5 py-2 text-left text-xs transition-colors ${
                  activeCategory === 'favorites'
                    ? 'bg-[#1c1a28] text-[#c2b2f5]'
                    : 'text-[#cfd6e2] hover:bg-[#14171e]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Star className="h-3.5 w-3.5" />
                  Favorites
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#667085]">
                  {favoriteIds.length}
                </span>
              </button>
            </div>

            {/* 17 Camera Categories */}
            <div className="space-y-0.5">
              {categories.map((cat) => {
                const isActive = activeCategory === cat.id;
                const count = cat.id === 'old-internet-manipulation' ? 20 : 10;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className={`group flex w-full flex-col gap-0 rounded-sm px-2.5 py-1.5 text-left transition-colors ${
                      isActive ? 'bg-[#161c24] text-[#eef1f5]' : 'text-[#98a2b3] hover:bg-[#12151b] hover:text-[#eef1f5]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs font-medium truncate">
                        <span
                          className="font-mono text-[10px] tracking-wider"
                          style={{ color: isActive ? '#94e2ff' : '#667085' }}
                        >
                          {cat.code}
                        </span>
                        <span className="truncate">{cat.name}</span>
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-[#667085] shrink-0">
                        {count}
                      </span>
                    </div>
                    <span className="pl-4 text-[10px] leading-tight text-[#667085]">
                      {cat.era}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'recipes' && (
          <div className="p-3 space-y-3">
            <div className="space-y-2">
              <label htmlFor="recipe-name-input" className="block text-[11px] text-[#98a2b3]">
                Save current camera settings locally
              </label>
              <div className="flex gap-1.5">
                <input
                  id="recipe-name-input"
                  type="text"
                  value={recipeName}
                  onChange={(e) => setRecipeName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave();
                  }}
                  placeholder="e.g. Night Flash 2004"
                  className="flex-1 min-w-0 rounded-sm border border-[#1f242e] bg-[#0e1116] px-2.5 py-1.5 text-xs text-[#eef1f5] placeholder-[#667085] focus:border-[#94e2ff]/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!recipeName.trim()}
                  className="rounded-sm bg-[#94e2ff] px-3 py-1.5 text-xs font-semibold text-[#07080a] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="border-t border-[#1f242e] pt-3 space-y-2">
              {savedRecipes.length === 0 ? (
                <p className="text-xs leading-relaxed text-[#667085]">
                  No saved recipes yet. Tune a preset or adjustments above, then save your custom look to reuse anytime.
                </p>
              ) : (
                savedRecipes.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-sm border border-[#1f242e] bg-[#0f1218] p-2.5 space-y-2"
                  >
                    {editingId === r.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              onRenameRecipe(r.id, editingName);
                              setEditingId(null);
                            }
                          }}
                          className="flex-1 min-w-0 rounded-sm border border-[#94e2ff]/60 bg-[#080a0d] px-2 py-1 text-xs text-[#eef1f5]"
                          autoFocus
                        />
                        <button
                          type="button"
                          aria-label="Confirm rename"
                          onClick={() => {
                            onRenameRecipe(r.id, editingName);
                            setEditingId(null);
                          }}
                          className="p-1 text-[#94e2ff]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onLoadRecipe(r)}
                          className="text-left text-xs font-medium text-[#eef1f5] hover:text-[#94e2ff] truncate"
                        >
                          {r.name}
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Rename ${r.name}`}
                            onClick={() => {
                              setEditingId(r.id);
                              setEditingName(r.name);
                            }}
                            className="p-1 text-[#667085] hover:text-[#eef1f5]"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${r.name}`}
                            onClick={() => onDeleteRecipe(r.id)}
                            className="p-1 text-[#667085] hover:text-[#f87171]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[10px] text-[#667085] font-mono tabular-nums">
                      <span>Intensity {r.intensity}%</span>
                      <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="p-3 space-y-2">
            {recentEdits.length === 0 ? (
              <p className="text-xs leading-relaxed text-[#667085]">
                Your recently applied camera profiles will appear here for quick recall.
              </p>
            ) : (
              recentEdits.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onApplyPreset(item.presetId)}
                  className="flex w-full items-center justify-between gap-2 rounded-sm border border-[#1f242e] bg-[#0f1218] px-2.5 py-2 text-left transition-colors hover:border-[#94e2ff]/40"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-[#eef1f5]">
                      {item.presetName}
                    </div>
                    <div className="truncate text-[10px] text-[#667085]">
                      {item.imageLabel}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] tabular-nums text-[#667085] shrink-0">
                    {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
