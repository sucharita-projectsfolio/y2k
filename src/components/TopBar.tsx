'use client';

import { Download } from 'lucide-react';

interface TopBarProps {
  hasImage: boolean;
  onOpenHDRescue: () => void;
  onOpenExport: () => void;
  onTriggerUpload: () => void;
  onToggleCompare: () => void;
  compareActive: boolean;
  onResetAll: () => void;
}

export function TopBar({
  hasImage,
  onOpenHDRescue,
  onOpenExport,
  onTriggerUpload,
  onToggleCompare,
  compareActive,
  onResetAll,
}: TopBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-6 border-b border-[#1f242e] bg-[#090b0f] px-4 md:px-6">
      {/* Zone 1: Single clean wordmark */}
      <a
        href="#studio"
        className="font-display text-base font-bold tracking-[0.14em] text-[#eef1f5] whitespace-nowrap shrink-0"
      >
        AFTERFLASH
      </a>

      {/* Zone 2: Concise single-line studio links */}
      <nav className="hidden items-center gap-6 text-[13px] font-medium text-[#98a2b3] md:flex" aria-label="Studio navigation">
        <button
          type="button"
          onClick={onTriggerUpload}
          className="transition-colors hover:text-[#eef1f5] whitespace-nowrap shrink-0"
        >
          Open Photo
        </button>
        <button
          type="button"
          onClick={onOpenHDRescue}
          disabled={!hasImage}
          className="transition-colors hover:text-[#eef1f5] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          HD Rescue
        </button>
        <button
          type="button"
          onClick={onToggleCompare}
          disabled={!hasImage}
          className={`transition-colors disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 ${
            compareActive ? 'text-[#94e2ff]' : 'hover:text-[#eef1f5]'
          }`}
        >
          Compare
        </button>
        <button
          type="button"
          onClick={onResetAll}
          disabled={!hasImage}
          className="transition-colors hover:text-[#eef1f5] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          Reset
        </button>
      </nav>

      {/* Zone 3: Primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          disabled={!hasImage}
          className="flex items-center gap-2 rounded-sm bg-[#94e2ff] px-4 py-2 text-xs font-semibold text-[#07080a] transition-colors hover:bg-[#b5ebff] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Export
        </button>
      </div>
    </header>
  );
}
