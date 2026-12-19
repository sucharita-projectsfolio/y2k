'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Grid2X2, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useCameraEditor } from '../hooks/useCameraEditor';
import { TopBar } from './TopBar';
import { LeftSidebar } from './LeftSidebar';
import { CanvasViewport } from './CanvasViewport';
import { RightSidebar } from './RightSidebar';
import { PresetFilmstrip } from './PresetFilmstrip';
import { HDRescueModal } from './HDRescueModal';
import { ExportModal } from './ExportModal';

type MobileDrawer = 'none' | 'presets' | 'adjust';

export function AfterflashStudio() {
  const editor = useCameraEditor();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hdModalOpen, setHdModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<MobileDrawer>('none');

  const triggerUpload = () => {
    fileInputRef.current?.click();
  };

  // Support global keyboard shortcuts (Undo / Redo / Hold Original with Backslash)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) editor.redo();
        else editor.undo();
      } else if (e.key === '\\') {
        editor.setHoldingOriginal(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === '\\') editor.setHoldingOriginal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [editor]);

  // Support ?demo=1 query param to jump straight in with demo frame loaded
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1' && !editor.imageInfo) {
      editor.loadDemoFrame();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div id="studio" className="flex h-dvh w-full flex-col overflow-hidden bg-[#07080a] text-[#eef1f5]">
      {/* Hidden local file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        className="hidden"
        aria-label="Upload photograph file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void editor.uploadFile(file);
          e.target.value = '';
        }}
      />

      <TopBar
        hasImage={Boolean(editor.imageInfo)}
        onOpenHDRescue={() => setHdModalOpen(true)}
        onOpenExport={() => setExportModalOpen(true)}
        onTriggerUpload={triggerUpload}
        onToggleCompare={() =>
          editor.setCompareMode(editor.compareMode === 'split' ? 'normal' : 'split')
        }
        compareActive={editor.compareMode !== 'normal'}
        onResetAll={editor.resetAll}
      />

      {/* Global error alert */}
      {editor.errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between border-b border-[#5c2329] bg-[#241013] px-4 py-2 text-xs text-[#fca5a5]"
        >
          <span>{editor.errorMessage}</span>
          <button
            type="button"
            onClick={() => editor.setErrorMessage(null)}
            aria-label="Dismiss error"
            className="p-0.5 text-[#fca5a5] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main 3-Column Desktop Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Sidebar */}
        <div className="hidden lg:flex lg:h-full">
          <LeftSidebar
            categories={editor.categories}
            activeCategory={editor.activeCategory}
            onSelectCategory={editor.setActiveCategory}
            searchQuery={editor.searchQuery}
            onSearchChange={editor.setSearchQuery}
            favoriteIds={editor.favoriteIds}
            allPresetsCount={editor.allPresetsCount}
            savedRecipes={editor.savedRecipes}
            recentEdits={editor.recentEdits}
            onSaveRecipe={editor.saveRecipe}
            onLoadRecipe={editor.loadRecipe}
            onRenameRecipe={editor.renameRecipe}
            onDeleteRecipe={editor.deleteRecipe}
            onApplyPreset={editor.applyPreset}
            onTriggerUpload={triggerUpload}
            onLoadDemoFrame={editor.loadDemoFrame}
            onRandomize={editor.randomizeLook}
            hasImage={Boolean(editor.imageInfo)}
          />
        </div>

        {/* Center Viewport + Bottom Filmstrip */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <CanvasViewport
            outputCanvasRef={editor.outputCanvasRef}
            originalCanvasRef={editor.originalCanvasRef}
            imageInfo={editor.imageInfo}
            renderedDims={editor.renderedDims}
            activePresetName={editor.activePreset?.name || null}
            compareMode={editor.compareMode}
            onChangeCompareMode={editor.setCompareMode}
            holdingOriginal={editor.holdingOriginal}
            onHoldingOriginal={editor.setHoldingOriginal}
            splitPosition={editor.splitPosition}
            onSplitPositionChange={editor.setSplitPosition}
            zoom={editor.zoom}
            onZoomChange={editor.setZoom}
            canUndo={editor.canUndo}
            canRedo={editor.canRedo}
            onUndo={editor.undo}
            onRedo={editor.redo}
            onRotate90={editor.rotate90}
            onFlipH={editor.flipHorizontal}
            onFlipV={editor.flipVertical}
            isCropActive={editor.isCropActive}
            onToggleCrop={() => editor.setIsCropActive((v) => !v)}
            crop={editor.transform.crop}
            onCropChange={editor.setCrop}
            onResetCrop={editor.resetCrop}
            isRendering={editor.isRendering}
            onFileDrop={(file) => void editor.uploadFile(file)}
            onTriggerUpload={triggerUpload}
            onLoadDemoFrame={editor.loadDemoFrame}
          />

          <PresetFilmstrip
            presets={editor.filteredPresets}
            activePresetId={editor.activePresetId}
            favoriteIds={editor.favoriteIds}
            thumbsMap={editor.thumbsMap}
            onSelectPreset={editor.applyPreset}
            onToggleFavorite={editor.toggleFavorite}
          />
        </div>

        {/* Desktop Right Sidebar */}
        <div className="hidden lg:flex lg:h-full">
          <RightSidebar
            settings={editor.settings}
            activePreset={editor.activePreset}
            intensity={editor.intensity}
            onIntensityChange={editor.setIntensity}
            onUpdateSection={editor.updateSection}
            onToggleGroup={editor.toggleEffectGroup}
            onResetSection={editor.resetSection}
            onResetAll={editor.resetAll}
            onRestoreGeometry={editor.restoreGeometry}
            onApplyExperimentalPalette={editor.applyExperimentalPalette}
            onAddLayer={editor.addLayer}
            onUpdateLayer={editor.updateLayer}
            onMoveLayer={editor.moveLayer}
            onDuplicateLayer={editor.duplicateLayer}
            onDeleteLayer={editor.deleteLayer}
            onApplyStarterLook={editor.applyStarterLook}
            onCommitHistory={editor.pushHistory}
          />
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile studio tools"
        className="flex h-14 shrink-0 items-center justify-around border-t border-[#1f242e] bg-[#090b0f] lg:hidden"
      >
        <button
          type="button"
          onClick={() => setMobileDrawer(mobileDrawer === 'presets' ? 'none' : 'presets')}
          className={`flex flex-col items-center gap-1 px-3 py-1 text-[10px] ${
            mobileDrawer === 'presets' ? 'text-[#94e2ff]' : 'text-[#98a2b3]'
          }`}
        >
          <Grid2X2 className="h-4 w-4" />
          Presets
        </button>
        <button
          type="button"
          onClick={() => setMobileDrawer(mobileDrawer === 'adjust' ? 'none' : 'adjust')}
          className={`flex flex-col items-center gap-1 px-3 py-1 text-[10px] ${
            mobileDrawer === 'adjust' ? 'text-[#94e2ff]' : 'text-[#98a2b3]'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Adjust
        </button>
        <button
          type="button"
          disabled={!editor.imageInfo}
          onClick={() => {
            setMobileDrawer('none');
            setHdModalOpen(true);
          }}
          className="flex flex-col items-center gap-1 px-3 py-1 text-[10px] text-[#98a2b3] disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" />
          Rescue
        </button>
        <button
          type="button"
          disabled={!editor.imageInfo}
          onClick={() => {
            setMobileDrawer('none');
            setExportModalOpen(true);
          }}
          className="flex flex-col items-center gap-1 px-3 py-1 text-[10px] text-[#94e2ff] disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </nav>

      {/* Mobile Slide-Up Drawers */}
      {mobileDrawer !== 'none' && (
        <div className="fixed inset-x-0 bottom-14 z-40 flex max-h-[62vh] flex-col border-t border-[#2a3240] bg-[#0b0d11] shadow-2xl lg:hidden">
          <div className="flex items-center justify-between border-b border-[#1f242e] px-4 py-2">
            <span className="text-xs font-medium text-[#eef1f5]">
              {mobileDrawer === 'presets' ? 'Categories & Recipes' : 'Adjustments & Effects'}
            </span>
            <button
              type="button"
              onClick={() => setMobileDrawer('none')}
              aria-label="Close drawer"
              className="p-1 text-[#98a2b3]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {mobileDrawer === 'presets' ? (
              <LeftSidebar
                categories={editor.categories}
                activeCategory={editor.activeCategory}
                onSelectCategory={(cat) => {
                  editor.setActiveCategory(cat);
                  setMobileDrawer('none');
                }}
                searchQuery={editor.searchQuery}
                onSearchChange={editor.setSearchQuery}
                favoriteIds={editor.favoriteIds}
                allPresetsCount={editor.allPresetsCount}
                savedRecipes={editor.savedRecipes}
                recentEdits={editor.recentEdits}
                onSaveRecipe={editor.saveRecipe}
                onLoadRecipe={(r) => {
                  editor.loadRecipe(r);
                  setMobileDrawer('none');
                }}
                onRenameRecipe={editor.renameRecipe}
                onDeleteRecipe={editor.deleteRecipe}
                onApplyPreset={(id) => {
                  editor.applyPreset(id);
                  setMobileDrawer('none');
                }}
                onTriggerUpload={() => {
                  triggerUpload();
                  setMobileDrawer('none');
                }}
                onLoadDemoFrame={() => {
                  editor.loadDemoFrame();
                  setMobileDrawer('none');
                }}
                onRandomize={editor.randomizeLook}
                hasImage={Boolean(editor.imageInfo)}
              />
            ) : (
              <RightSidebar
                settings={editor.settings}
                activePreset={editor.activePreset}
                intensity={editor.intensity}
                onIntensityChange={editor.setIntensity}
                onUpdateSection={editor.updateSection}
                onToggleGroup={editor.toggleEffectGroup}
                onResetSection={editor.resetSection}
                onResetAll={editor.resetAll}
                onRestoreGeometry={editor.restoreGeometry}
                onApplyExperimentalPalette={editor.applyExperimentalPalette}
                onAddLayer={editor.addLayer}
                onUpdateLayer={editor.updateLayer}
                onMoveLayer={editor.moveLayer}
                onDuplicateLayer={editor.duplicateLayer}
                onDeleteLayer={editor.deleteLayer}
                onApplyStarterLook={editor.applyStarterLook}
                onCommitHistory={editor.pushHistory}
              />
            )}
          </div>
        </div>
      )}

      {/* Subtle transient feedback toast */}
      {editor.toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-32 left-1/2 z-50 -translate-x-1/2 rounded-sm border border-[#2b3444] bg-[#0f131a]/95 px-3.5 py-1.5 text-xs text-[#eef1f5] shadow-xl lg:bottom-[132px]"
        >
          {editor.toastMessage}
        </div>
      )}

      {/* Optional Natural HD Rescue Modal */}
      <HDRescueModal
        open={hdModalOpen}
        onClose={() => setHdModalOpen(false)}
        sourceAsset={editor.sourceAssetRef.current}
        transform={editor.transform}
        onApplyEnhanced={editor.applyEnhancedSource}
      />

      {/* Full-Resolution Export Modal */}
      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        sourceAsset={editor.sourceAssetRef.current}
        imageName={editor.imageInfo?.name || 'afterflash-photo'}
        presetName={editor.activePreset?.name || null}
        transform={editor.transform}
        settings={editor.settings}
        intensity={editor.intensity}
      />
    </div>
  );
}
