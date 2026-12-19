'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CameraSettings,
  DEFAULT_GEOMETRY,
  DEFAULT_TRANSFORM,
  EffectLayer,
  PresetCategoryId,
  RecentEdit,
  SavedRecipe,
  TransformState,
  cloneSettings,
  createDefaultSettings,
  mergePresetSettings,
} from '../editor/types';
import { createDemoSceneCanvas } from '../engine/demoScene';
import {
  detectWebGL2Support,
  drawTransformedSource,
  processPixelBufferWithGeometry,
  renderCanvasWithOverlays,
} from '../engine/renderPipeline';
import { STARTER_LOOKS, type StarterLook } from '../engine/layerStack';
import { EXPERIMENTAL_COLOUR_PALETTES } from '../presets/experimentalPalettes';
import { ALL_PRESETS, PRESET_CATEGORIES, getPresetById } from '../presets/presetData';
import { loadLocalImageFile } from '../utils/imageLoader';
import {
  loadFavoriteIds,
  loadRecentEdits,
  loadSavedRecipes,
  saveFavoriteIds,
  saveRecentEdits,
  saveSavedRecipes,
} from '../utils/storage';
import type { WorkerRenderResponse } from '../workers/imageWorker';

export type CompareMode = 'normal' | 'split' | 'side-by-side';

export interface ActiveImageInfo {
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
  isDemo: boolean;
}

const PREVIEW_MAX_DIM = 860;
const THUMB_MAX_DIM = 112;
const MAX_HISTORY = 30;

interface HistorySnapshot {
  settings: CameraSettings;
  activePresetId: string | null;
  intensity: number;
}

export function useCameraEditor() {
  const [imageInfo, setImageInfo] = useState<ActiveImageInfo | null>(null);
  const [sourceVersion, setSourceVersion] = useState(0);
  const [activeCategory, setActiveCategory] = useState<PresetCategoryId | 'all' | 'favorites'>('cyber-blue');
  const [searchQuery, setSearchQuery] = useState('');
  const [activePresetId, setActivePresetId] = useState<string | null>('chrome-blue');
  const [intensity, setIntensity] = useState(90);
  const [settings, setSettings] = useState<CameraSettings>(() =>
    mergePresetSettings(getPresetById('chrome-blue')?.settings || {})
  );
  const [transform, setTransform] = useState<TransformState>(DEFAULT_TRANSFORM);
  const [compareMode, setCompareMode] = useState<CompareMode>('normal');
  const [holdingOriginal, setHoldingOriginal] = useState(false);
  const [splitPosition, setSplitPosition] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [isCropActive, setIsCropActive] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [webglAvailable, setWebglAvailable] = useState(false);

  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>([]);
  const [recentEdits, setRecentEdits] = useState<RecentEdit[]>([]);
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [thumbsMap, setThumbsMap] = useState<Record<string, string>>({});
  const [renderedDims, setRenderedDims] = useState<{ width: number; height: number } | null>(null);

  const sourceAssetRef = useRef<{
    el: HTMLImageElement | HTMLCanvasElement;
    width: number;
    height: number;
    objectUrl: string | null;
  } | null>(null);
  const previewBaseRef = useRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null);
  const thumbBaseRef = useRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const renderJobIdRef = useRef(0);
  const renderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const thumbCancelRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestSettingsRef = useRef(settings);
  latestSettingsRef.current = settings;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 2600);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      setFavoriteIds(loadFavoriteIds());
      setSavedRecipes(loadSavedRecipes());
      setRecentEdits(loadRecentEdits());
      setWebglAvailable(detectWebGL2Support());
    });

    try {
      const worker = new Worker(new URL('../workers/imageWorker.ts', import.meta.url));
      worker.onmessage = (event: MessageEvent<WorkerRenderResponse>) => {
        const { id, width, height, buffer } = event.data;
        if (id !== renderJobIdRef.current) return;
        const canvas = outputCanvasRef.current;
        if (!canvas) return;
        renderCanvasWithOverlays(canvas, new Uint8ClampedArray(buffer), width, height, latestSettingsRef.current, 2004);
        setRenderedDims({ width, height });
        setIsRendering(false);
      };
      worker.onerror = () => {
        worker.terminate();
        workerRef.current = null;
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }

    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      if (sourceAssetRef.current?.objectUrl) {
        URL.revokeObjectURL(sourceAssetRef.current.objectUrl);
      }
    };
  }, []);

  const pushHistory = useCallback(
    (nextSettings: CameraSettings, nextPresetId: string | null, nextIntensity: number) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        sliced.push({ settings: cloneSettings(nextSettings), activePresetId: nextPresetId, intensity: nextIntensity });
        if (sliced.length > MAX_HISTORY) sliced.shift();
        setHistoryIndex(sliced.length - 1);
        return sliced;
      });
    },
    [historyIndex]
  );

  const rebuildPreviewBuffer = useCallback(() => {
    const asset = sourceAssetRef.current;
    if (!asset) {
      previewBaseRef.current = null;
      thumbBaseRef.current = null;
      return;
    }
    const previewCanvas = drawTransformedSource(asset.el, asset.width, asset.height, transform, PREVIEW_MAX_DIM);
    const pData = previewCanvas.getContext('2d')!.getImageData(0, 0, previewCanvas.width, previewCanvas.height);
    previewBaseRef.current = { data: new Uint8ClampedArray(pData.data), width: previewCanvas.width, height: previewCanvas.height };

    if (originalCanvasRef.current) {
      originalCanvasRef.current.width = previewCanvas.width;
      originalCanvasRef.current.height = previewCanvas.height;
      originalCanvasRef.current.getContext('2d')?.drawImage(previewCanvas, 0, 0);
    }

    const thumbCanvas = drawTransformedSource(asset.el, asset.width, asset.height, transform, THUMB_MAX_DIM);
    const tData = thumbCanvas.getContext('2d')!.getImageData(0, 0, thumbCanvas.width, thumbCanvas.height);
    thumbBaseRef.current = { data: new Uint8ClampedArray(tData.data), width: thumbCanvas.width, height: thumbCanvas.height };
    previewCanvas.width = 0; previewCanvas.height = 0;
    thumbCanvas.width = 0; thumbCanvas.height = 0;
    setThumbsMap({});
  }, [transform]);

  const triggerRender = useCallback(
    (curSettings: CameraSettings, curIntensity: number, immediate = false) => {
      const base = previewBaseRef.current;
      const canvas = outputCanvasRef.current;
      if (!base || !canvas) return;

      const execute = () => {
        const jobId = ++renderJobIdRef.current;
        setIsRendering(true);
        if (workerRef.current) {
          try {
            const copy = new Uint8ClampedArray(base.data);
            workerRef.current.postMessage(
              { id: jobId, width: base.width, height: base.height, buffer: copy.buffer, settings: curSettings, intensity: curIntensity, seed: 2004 },
              [copy.buffer]
            );
            return;
          } catch {}
        }
        requestAnimationFrame(() => {
          if (jobId !== renderJobIdRef.current) return;
          const res = processPixelBufferWithGeometry(base.data, base.width, base.height, curSettings, { intensity: curIntensity, seed: 2004 });
          renderCanvasWithOverlays(canvas, res.data, res.width, res.height, curSettings, 2004);
          setRenderedDims({ width: res.width, height: res.height });
          setIsRendering(false);
        });
      };

      if (renderTimerRef.current) clearTimeout(renderTimerRef.current);
      if (immediate) execute();
      else renderTimerRef.current = setTimeout(execute, 28);
    },
    []
  );

  useEffect(() => {
    if (!imageInfo) return;
    rebuildPreviewBuffer();
    triggerRender(settings, intensity, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceVersion, transform]);

  useEffect(() => {
    if (!imageInfo || !previewBaseRef.current) return;
    triggerRender(settings, intensity, false);
  }, [settings, intensity, imageInfo, triggerRender]);

  useEffect(() => {
    if (compareMode === 'normal' && !holdingOriginal) return;
    const base = previewBaseRef.current;
    const oCanvas = originalCanvasRef.current;
    if (!base || !oCanvas) return;
    oCanvas.width = base.width; oCanvas.height = base.height;
    oCanvas.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(base.data), base.width, base.height), 0, 0);
  }, [compareMode, holdingOriginal, sourceVersion, transform]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_PRESETS.filter((preset) => {
      if (activeCategory === 'favorites' && !favoriteIds.includes(preset.id)) return false;
      if (activeCategory !== 'all' && activeCategory !== 'favorites' && preset.category !== activeCategory) return false;
      if (!q) return true;
      return preset.name.toLowerCase().includes(q) || preset.description.toLowerCase().includes(q) || preset.pipelineTags.some((t) => t.toLowerCase().includes(q));
    });
  }, [activeCategory, searchQuery, favoriteIds]);

  useEffect(() => {
    const base = thumbBaseRef.current;
    if (!base || !imageInfo) return;
    const token = ++thumbCancelRef.current;
    const pending = filteredPresets.filter((p) => !thumbsMap[p.id]).slice(0, 24);
    if (pending.length === 0) return;

    let idx = 0;
    const pump = () => {
      if (token !== thumbCancelRef.current) return;
      const batch: Record<string, string> = {};
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = base.width; tempCanvas.height = base.height;
      const ctx = tempCanvas.getContext('2d');
      if (!ctx) return;
      const end = Math.min(pending.length, idx + 3);
      for (; idx < end; idx++) {
        const preset = pending[idx];
        const merged = mergePresetSettings(preset.settings);
        const processed = processPixelBufferWithGeometry(base.data, base.width, base.height, merged, { intensity: preset.defaultIntensity, seed: 2004 });
        renderCanvasWithOverlays(tempCanvas, processed.data, processed.width, processed.height, merged, 2004);
        batch[preset.id] = tempCanvas.toDataURL('image/jpeg', 0.72);
      }
      tempCanvas.width = 0; tempCanvas.height = 0;
      setThumbsMap((prev) => ({ ...prev, ...batch }));
      if (idx < pending.length) setTimeout(pump, 20);
    };
    const timer = setTimeout(pump, 40);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredPresets, sourceVersion, transform, imageInfo]);

  const uploadFile = useCallback(async (file: File) => {
    setErrorMessage(null);
    try {
      const asset = await loadLocalImageFile(file);
      if (sourceAssetRef.current?.objectUrl) URL.revokeObjectURL(sourceAssetRef.current.objectUrl);
      sourceAssetRef.current = { el: asset.bitmap, width: asset.width, height: asset.height, objectUrl: asset.objectUrl };
      setTransform(DEFAULT_TRANSFORM);
      setZoom(1);
      setImageInfo({ name: asset.name, width: asset.width, height: asset.height, sizeBytes: asset.sizeBytes, isDemo: false });
      setSourceVersion((v) => v + 1);
      setHistory([{ settings: cloneSettings(settings), activePresetId, intensity }]);
      setHistoryIndex(0);
      showToast(`Loaded ${asset.name} (${asset.width}×${asset.height})`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load image file.');
    }
  }, [activePresetId, intensity, settings, showToast]);

  const loadDemoFrame = useCallback(() => {
    setErrorMessage(null);
    const canvas = createDemoSceneCanvas(960, 720);
    if (sourceAssetRef.current?.objectUrl) URL.revokeObjectURL(sourceAssetRef.current.objectUrl);
    sourceAssetRef.current = { el: canvas, width: canvas.width, height: canvas.height, objectUrl: null };
    setTransform(DEFAULT_TRANSFORM);
    setZoom(1);
    setImageInfo({ name: 'CCD_Test_Frame_2004.png', width: canvas.width, height: canvas.height, sizeBytes: 0, isDemo: true });
    setSourceVersion((v) => v + 1);
    setHistory([{ settings: cloneSettings(settings), activePresetId, intensity }]);
    setHistoryIndex(0);
    showToast('Loaded offline Y2K studio test frame');
  }, [activePresetId, intensity, settings, showToast]);

  const applyPreset = useCallback((presetId: string) => {
    const preset = getPresetById(presetId);
    if (!preset) return;
    const merged = mergePresetSettings(preset.settings);
    setActivePresetId(preset.id);
    setIntensity(preset.defaultIntensity);
    setSettings(merged);
    pushHistory(merged, preset.id, preset.defaultIntensity);
    const entry: RecentEdit = { id: `${preset.id}-${Date.now()}`, presetId: preset.id, presetName: preset.name, timestamp: Date.now(), imageLabel: imageInfo?.name || 'Untitled frame' };
    setRecentEdits((prev) => {
      const next = [entry, ...prev.filter((r) => r.presetId !== preset.id)].slice(0, 20);
      saveRecentEdits(next);
      return next;
    });
  }, [imageInfo, pushHistory]);

  const updateSection = useCallback(<K extends keyof CameraSettings>(section: K, patch: Partial<CameraSettings[K]>, commitHistory = false) => {
    setSettings((prev) => {
      const next: CameraSettings = { ...prev, [section]: { ...prev[section], ...patch } };
      if (commitHistory) pushHistory(next, activePresetId, intensity);
      return next;
    });
  }, [activePresetId, intensity, pushHistory]);

  const toggleEffectGroup = useCallback((group: keyof CameraSettings['toggles']) => {
    setSettings((prev) => {
      const next: CameraSettings = { ...prev, toggles: { ...prev.toggles, [group]: !prev.toggles[group] } };
      pushHistory(next, activePresetId, intensity);
      return next;
    });
  }, [activePresetId, intensity, pushHistory]);

  const resetSection = useCallback((group: keyof CameraSettings['toggles']) => {
    const defaults = createDefaultSettings();
    setSettings((prev) => {
      const next: CameraSettings = { ...prev, [group]: defaults[group] };
      pushHistory(next, activePresetId, intensity);
      return next;
    });
    showToast(`Reset ${group} adjustments`);
  }, [activePresetId, intensity, pushHistory, showToast]);

  const resetAll = useCallback(() => {
    const defaults = createDefaultSettings();
    setActivePresetId(null);
    setIntensity(100);
    setSettings(defaults);
    setTransform(DEFAULT_TRANSFORM);
    pushHistory(defaults, null, 100);
    showToast('All adjustments reset to original');
  }, [pushHistory, showToast]);

  const undo = useCallback(() => {
    if (historyIndex <= 0) return;
    const prevIdx = historyIndex - 1;
    const snap = history[prevIdx];
    setHistoryIndex(prevIdx);
    setSettings(cloneSettings(snap.settings));
    setActivePresetId(snap.activePresetId);
    setIntensity(snap.intensity);
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const snap = history[nextIdx];
    setHistoryIndex(nextIdx);
    setSettings(cloneSettings(snap.settings));
    setActivePresetId(snap.activePresetId);
    setIntensity(snap.intensity);
  }, [history, historyIndex]);

  const randomizeLook = useCallback(() => {
    const basePreset = ALL_PRESETS[Math.floor(Math.random() * ALL_PRESETS.length)];
    const merged = mergePresetSettings(basePreset.settings);
    merged.basic.exposure = Math.max(-28, Math.min(28, merged.basic.exposure + Math.round((Math.random() - 0.5) * 14)));
    merged.basic.temperature = Math.max(-65, Math.min(45, merged.basic.temperature + Math.round((Math.random() - 0.5) * 18)));
    merged.texture.grainAmount = Math.max(0, Math.min(75, merged.texture.grainAmount + Math.round((Math.random() - 0.5) * 16)));
    merged.optics.bloom = Math.max(0, Math.min(80, merged.optics.bloom + Math.round((Math.random() - 0.5) * 18)));
    const nextInt = 72 + Math.round(Math.random() * 26);
    setActiveCategory(basePreset.category);
    setActivePresetId(basePreset.id);
    setIntensity(nextInt);
    setSettings(merged);
    pushHistory(merged, basePreset.id, nextInt);
    showToast(`Remixed ${basePreset.name}`);
  }, [pushHistory, showToast]);

  const toggleFavorite = useCallback((presetId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(presetId) ? prev.filter((id) => id !== presetId) : [presetId, ...prev];
      saveFavoriteIds(next);
      return next;
    });
  }, []);

  const saveRecipe = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const recipe: SavedRecipe = { id: `recipe-${Date.now()}`, name: trimmed, createdAt: Date.now(), basePresetId: activePresetId, intensity, settings: cloneSettings(settings) };
    setSavedRecipes((prev) => { const next = [recipe, ...prev]; saveSavedRecipes(next); return next; });
    showToast(`Saved recipe "${trimmed}"`);
  }, [activePresetId, intensity, settings, showToast]);

  const loadRecipe = useCallback((recipe: SavedRecipe) => {
    const cloned = cloneSettings(recipe.settings);
    setSettings(cloned);
    setActivePresetId(recipe.basePresetId);
    setIntensity(recipe.intensity);
    pushHistory(cloned, recipe.basePresetId, recipe.intensity);
    showToast(`Applied recipe "${recipe.name}"`);
  }, [pushHistory, showToast]);

  const renameRecipe = useCallback((id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setSavedRecipes((prev) => { const next = prev.map((r) => (r.id === id ? { ...r, name: trimmed } : r)); saveSavedRecipes(next); return next; });
  }, []);

  const deleteRecipe = useCallback((id: string) => {
    setSavedRecipes((prev) => { const next = prev.filter((r) => r.id !== id); saveSavedRecipes(next); return next; });
    showToast('Recipe removed');
  }, [showToast]);

  const applyEnhancedSource = useCallback((enhancedCanvas: HTMLCanvasElement) => {
    if (sourceAssetRef.current?.objectUrl) URL.revokeObjectURL(sourceAssetRef.current.objectUrl);
    sourceAssetRef.current = { el: enhancedCanvas, width: enhancedCanvas.width, height: enhancedCanvas.height, objectUrl: null };
    setTransform(DEFAULT_TRANSFORM);
    setImageInfo((prev) => prev ? { ...prev, width: enhancedCanvas.width, height: enhancedCanvas.height } : { name: 'Enhanced_Frame.png', width: enhancedCanvas.width, height: enhancedCanvas.height, sizeBytes: 0, isDemo: false });
    setSourceVersion((v) => v + 1);
    showToast(`Applied Natural HD Rescue (${enhancedCanvas.width}×${enhancedCanvas.height})`);
  }, [showToast]);

  const restoreGeometry = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, geometry: { ...DEFAULT_GEOMETRY } };
      pushHistory(next, activePresetId, intensity);
      return next;
    });
    setTransform(DEFAULT_TRANSFORM);
    showToast('Restored original geometry');
  }, [activePresetId, intensity, pushHistory, showToast]);

  const applyExperimentalPalette = useCallback((paletteId: string) => {
    const pal = EXPERIMENTAL_COLOUR_PALETTES.find((p) => p.id === paletteId);
    if (!pal) return;
    setSettings((prev) => {
      const next: CameraSettings = {
        ...prev,
        basic: { ...prev.basic, ...pal.basic },
        colour: { ...prev.colour, ...pal.colour },
        toggles: { ...prev.toggles, basic: true, colour: true },
      };
      pushHistory(next, activePresetId, intensity);
      return next;
    });
    showToast(`Applied "${pal.name}" palette`);
  }, [activePresetId, intensity, pushHistory, showToast]);

  const addLayer = useCallback((layer: EffectLayer) => {
    setSettings((prev) => {
      const next: CameraSettings = {
        ...prev,
        layers: [...(prev.layers || []), layer],
        toggles: { ...prev.toggles, layers: true },
      };
      pushHistory(next, activePresetId, intensity);
      return next;
    });
    showToast(`Added "${layer.name}" layer`);
  }, [activePresetId, intensity, pushHistory, showToast]);

  const updateLayer = useCallback((id: string, patch: Partial<EffectLayer>, commitHistory = false) => {
    setSettings((prev) => {
      const next: CameraSettings = {
        ...prev,
        layers: (prev.layers || []).map((l) => (l.id === id ? { ...l, ...patch, params: patch.params ? { ...l.params, ...patch.params } : l.params } : l)),
      };
      if (commitHistory) pushHistory(next, activePresetId, intensity);
      return next;
    });
  }, [activePresetId, intensity, pushHistory]);

  const moveLayer = useCallback((id: string, direction: -1 | 1) => {
    setSettings((prev) => {
      const list = [...(prev.layers || [])];
      const idx = list.findIndex((l) => l.id === id);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= list.length) return prev;
      const [item] = list.splice(idx, 1);
      list.splice(target, 0, item);
      const next: CameraSettings = { ...prev, layers: list };
      pushHistory(next, activePresetId, intensity);
      return next;
    });
  }, [activePresetId, intensity, pushHistory]);

  const duplicateLayer = useCallback((id: string) => {
    setSettings((prev) => {
      const list = [...(prev.layers || [])];
      const idx = list.findIndex((l) => l.id === id);
      if (idx < 0) return prev;
      const copy: EffectLayer = {
        ...list[idx],
        id: `layer-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        name: `${list[idx].name} copy`,
        params: { ...list[idx].params },
      };
      list.splice(idx + 1, 0, copy);
      const next: CameraSettings = { ...prev, layers: list };
      pushHistory(next, activePresetId, intensity);
      return next;
    });
    showToast('Duplicated effect layer');
  }, [activePresetId, intensity, pushHistory, showToast]);

  const deleteLayer = useCallback((id: string) => {
    setSettings((prev) => {
      const next: CameraSettings = {
        ...prev,
        layers: (prev.layers || []).filter((l) => l.id !== id),
      };
      pushHistory(next, activePresetId, intensity);
      return next;
    });
  }, [activePresetId, intensity, pushHistory]);

  const applyStarterLook = useCallback((lookId: string) => {
    const look: StarterLook | undefined = STARTER_LOOKS.find((l) => l.id === lookId);
    if (!look) return;
    const base = createDefaultSettings();
    const clonedLayers = look.layers.map((l, i) => ({
      ...l,
      id: `layer-${Date.now()}-${i}`,
      params: { ...l.params },
    }));
    const next: CameraSettings = {
      ...base,
      layers: clonedLayers,
      toggles: { ...base.toggles, layers: true },
    };
    setActivePresetId(null);
    setIntensity(100);
    setSettings(next);
    pushHistory(next, null, 100);
    showToast(`Loaded ${look.code}: ${look.name}`);
  }, [pushHistory, showToast]);

  const rotate90 = useCallback(() => setTransform((p) => ({ ...p, rotation: (((p.rotation + 90) % 360) as 0 | 90 | 180 | 270) })), []);
  const flipHorizontal = useCallback(() => setTransform((p) => ({ ...p, flipH: !p.flipH })), []);
  const flipVertical = useCallback(() => setTransform((p) => ({ ...p, flipV: !p.flipV })), []);
  const setCrop = useCallback((crop: TransformState['crop']) => setTransform((p) => ({ ...p, crop })), []);
  const resetCrop = useCallback(() => setTransform((p) => ({ ...p, crop: { x: 0, y: 0, w: 1, h: 1 } })), []);

  return {
    outputCanvasRef, originalCanvasRef, sourceAssetRef, imageInfo, renderedDims, activeCategory, setActiveCategory,
    searchQuery, setSearchQuery, activePresetId, activePreset: getPresetById(activePresetId) || null,
    intensity, setIntensity, settings, transform, compareMode, setCompareMode, holdingOriginal,
    setHoldingOriginal, splitPosition, setSplitPosition, zoom, setZoom, isCropActive, setIsCropActive,
    isRendering, errorMessage, setErrorMessage, toastMessage, webglAvailable, favoriteIds, savedRecipes,
    recentEdits, categories: PRESET_CATEGORIES, filteredPresets, allPresetsCount: ALL_PRESETS.length,
    thumbsMap, canUndo: historyIndex > 0, canRedo: historyIndex < history.length - 1,
    uploadFile, loadDemoFrame, applyPreset, updateSection, toggleEffectGroup, resetSection, resetAll,
    undo, redo, randomizeLook, toggleFavorite, saveRecipe, loadRecipe, renameRecipe, deleteRecipe,
    applyEnhancedSource, restoreGeometry, applyExperimentalPalette,
    addLayer, updateLayer, moveLayer, duplicateLayer, deleteLayer, applyStarterLook,
    rotate90, flipHorizontal, flipVertical, setCrop, resetCrop,
    pushHistory: () => pushHistory(settings, activePresetId, intensity),
  };
}
