'use client';

import { useRef, useState } from 'react';
import type { CurvePoint } from '../editor/types';
import { DEFAULT_CURVE } from '../editor/types';
import { RotateCcw } from 'lucide-react';

interface CurveEditorProps {
  points: CurvePoint[];
  onChange: (points: CurvePoint[]) => void;
  onCommit?: () => void;
}

const SIZE = 180;

export function CurveEditor({ points, onChange, onCommit }: CurveEditorProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  const updatePoint = (clientX: number, clientY: number, idx: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const next = points.map((p, i) => {
      if (i !== idx) return p;
      // Keep endpoints pinned horizontally
      if (i === 0) return { x: 0, y: ny };
      if (i === points.length - 1) return { x: 1, y: ny };
      const minX = points[i - 1].x + 0.04;
      const maxX = points[i + 1].x - 0.04;
      return { x: Math.max(minX, Math.min(maxX, nx)), y: ny };
    });
    onChange(next);
  };

  const pathData = points
    .map((p, i) => {
      const px = p.x * SIZE;
      const py = (1 - p.y) * SIZE;
      return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[#98a2b3]">Tone curve</span>
        <button
          type="button"
          onClick={() => {
            onChange(DEFAULT_CURVE.map((p) => ({ ...p })));
            onCommit?.();
          }}
          className="flex items-center gap-1 text-[11px] text-[#667085] transition-colors hover:text-[#94e2ff]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>
      <div className="flex justify-center border border-[#1f242e] bg-[#080a0d] p-2">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="h-[180px] w-[180px] touch-none select-none"
          onPointerMove={(e) => {
            if (draggingIdx !== null) updatePoint(e.clientX, e.clientY, draggingIdx);
          }}
          onPointerUp={() => {
            if (draggingIdx !== null) {
              setDraggingIdx(null);
              onCommit?.();
            }
          }}
          onPointerLeave={() => {
            if (draggingIdx !== null) {
              setDraggingIdx(null);
              onCommit?.();
            }
          }}
        >
          {/* Grid */}
          {[0.25, 0.5, 0.75].map((g) => (
            <g key={g}>
              <line x1={g * SIZE} y1={0} x2={g * SIZE} y2={SIZE} stroke="#191e27" strokeWidth="1" />
              <line x1={0} y1={g * SIZE} x2={SIZE} y2={g * SIZE} stroke="#191e27" strokeWidth="1" />
            </g>
          ))}
          {/* Diagonal baseline */}
          <line x1={0} y1={SIZE} x2={SIZE} y2={0} stroke="#28303e" strokeDasharray="3 3" strokeWidth="1" />
          {/* Active spline */}
          <path d={pathData} fill="none" stroke="#94e2ff" strokeWidth="2" />
          {/* Handles */}
          {points.map((p, idx) => (
            <circle
              key={idx}
              cx={p.x * SIZE}
              cy={(1 - p.y) * SIZE}
              r={draggingIdx === idx ? 7 : 5}
              fill={draggingIdx === idx ? '#94e2ff' : '#eef1f5'}
              stroke="#07080a"
              strokeWidth="2"
              className="cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraggingIdx(idx);
              }}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
