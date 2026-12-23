import {
  Brush,
  Download,
  Eraser,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { CanvasBackground, DrawingTool } from '../types/airCanvas';
import {
  BRUSH_SIZE_PRESETS,
  COLOR_PALETTE,
  MAX_BRUSH_SIZE,
  MIN_BRUSH_SIZE,
} from '../utils/colorPalette';

interface ToolbarProps {
  tool: DrawingTool;
  color: string;
  brushSize: number;
  background: CanvasBackground;
  canUndo: boolean;
  canRedo: boolean;
  hasStrokes: boolean;
  strokeCount: number;
  onToolChange: (tool: DrawingTool) => void;
  onColorChange: (color: string) => void;
  onBrushSizeChange: (size: number) => void;
  onBackgroundChange: (bg: CanvasBackground) => void;
  onUndo: () => void;
  onRedo: () => void;
  onRequestClear: () => void;
  onDownload: () => void;
}

const BACKGROUNDS: Array<{ id: CanvasBackground; label: string; swatchClass: string }> = [
  { id: 'dark', label: 'Dark', swatchClass: 'bg-[#101319] border-white/25' },
  { id: 'light', label: 'Light', swatchClass: 'bg-slate-100 border-slate-400/50' },
  {
    id: 'transparent',
    label: 'Clear',
    swatchClass: 'studio-checkerboard bg-[#0e1116] border-white/25',
  },
];

export function Toolbar({
  tool,
  color,
  brushSize,
  background,
  canUndo,
  canRedo,
  hasStrokes,
  strokeCount,
  onToolChange,
  onColorChange,
  onBrushSizeChange,
  onBackgroundChange,
  onUndo,
  onRedo,
  onRequestClear,
  onDownload,
}: ToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#12151c] px-3.5 py-2.5 sm:gap-4 sm:px-4"
    >
      {/* Left group: Tools + Colors */}
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        {/* Brush / Eraser segmented control */}
        <div className="flex items-center gap-1 rounded-xl bg-black/35 p-1 ring-1 ring-white/[0.06]">
          <button
            type="button"
            data-air-selectable="true"
            data-air-label="Brush"
            onClick={() => onToolChange('brush')}
            aria-pressed={tool === 'brush'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tool === 'brush'
                ? 'bg-white/[0.12] text-slate-50 shadow-sm'
                : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
            }`}
          >
            <Brush className="h-3.5 w-3.5" />
            <span>Brush</span>
          </button>
          <button
            type="button"
            data-air-selectable="true"
            data-air-label="Eraser"
            onClick={() => onToolChange('eraser')}
            aria-pressed={tool === 'eraser'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tool === 'eraser'
                ? 'bg-white/[0.12] text-slate-50 shadow-sm'
                : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Eraser</span>
          </button>
        </div>

        <div className="hidden h-6 w-px bg-white/[0.08] sm:block" aria-hidden="true" />

        {/* Color Swatches */}
        <div className="flex items-center gap-1.5" role="group" aria-label="Brush colors">
          {COLOR_PALETTE.map((swatch) => {
            const isSelected =
              tool === 'brush' && color.toLowerCase() === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.id}
                type="button"
                data-air-selectable="true"
                data-air-label={swatch.name}
                title={swatch.name}
                aria-label={`Color ${swatch.name}`}
                aria-pressed={isSelected}
                onClick={() => {
                  onColorChange(swatch.hex);
                  if (tool === 'eraser') {
                    onToolChange('brush');
                  }
                }}
                className={`group relative flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-150 cursor-pointer hover:scale-110 ${
                  isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#12151c]' : 'ring-1 ring-white/15'
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            );
          })}

          {/* Custom Color Picker */}
          <label
            title="Custom color"
            className="relative flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-white/25 bg-white/[0.04] text-[10px] font-medium text-slate-300 transition-colors hover:border-white/50 hover:bg-white/[0.08]"
          >
            <span aria-hidden="true">+</span>
            <input
              type="color"
              value={color}
              aria-label="Pick custom brush color"
              onChange={(e) => {
                onColorChange(e.target.value);
                if (tool === 'eraser') {
                  onToolChange('brush');
                }
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </div>

      {/* Middle group: Brush size */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/35"
            aria-hidden="true"
          >
            <span
              className="rounded-full transition-all duration-100"
              style={{
                width: `${Math.min(Math.max(brushSize * 0.48, 4), 22)}px`,
                height: `${Math.min(Math.max(brushSize * 0.48, 4), 22)}px`,
                backgroundColor: tool === 'eraser' ? '#94a3b8' : color,
              }}
            />
          </div>
          <input
            type="range"
            min={MIN_BRUSH_SIZE}
            max={MAX_BRUSH_SIZE}
            step={1}
            value={brushSize}
            aria-label="Brush size"
            onChange={(e) => onBrushSizeChange(Number(e.target.value))}
            className="studio-slider w-24 sm:w-28"
          />
          <span className="w-9 font-mono text-[11px] tabular-nums text-slate-300">
            {brushSize}px
          </span>
        </div>

        <div className="hidden items-center gap-1 xl:flex" role="group" aria-label="Brush size presets">
          {BRUSH_SIZE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              data-air-selectable="true"
              data-air-label={`${preset}px`}
              onClick={() => onBrushSizeChange(preset)}
              aria-pressed={brushSize === preset}
              className={`h-7 min-w-[30px] rounded-md px-1.5 font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                brushSize === preset
                  ? 'bg-white/[0.14] text-slate-50'
                  : 'text-slate-500 hover:bg-white/[0.06] hover:text-slate-200'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Right group: Background + History + Clear + Export */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Background Selector */}
        <div
          className="hidden items-center gap-1 rounded-xl bg-black/35 p-1 ring-1 ring-white/[0.06] md:flex"
          role="group"
          aria-label="Canvas background"
        >
          {BACKGROUNDS.map((bg) => (
            <button
              key={bg.id}
              type="button"
              data-air-selectable="true"
              data-air-label={`${bg.label} background`}
              title={`${bg.label} canvas background`}
              onClick={() => onBackgroundChange(bg.id)}
              aria-pressed={background === bg.id}
              className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                background === bg.id
                  ? 'bg-white/[0.12] text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full border ${bg.swatchClass}`} />
              <span>{bg.label}</span>
            </button>
          ))}
        </div>

        {/* Undo / Redo */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-air-selectable="true"
            data-air-label="Undo"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl/Cmd + Z)"
            aria-label="Undo"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-slate-200 transition-colors hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            data-air-selectable="true"
            data-air-label="Redo"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl/Cmd + Shift + Z)"
            aria-label="Redo"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-slate-200 transition-colors hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        {/* Clear */}
        <button
          type="button"
          data-air-selectable="true"
          data-air-label="Clear"
          onClick={onRequestClear}
          disabled={!hasStrokes}
          title="Clear canvas"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-rose-400/30 hover:bg-rose-500/15 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>

        {/* Download PNG (shown on mobile & desktop for quick access) */}
        <button
          type="button"
          data-air-selectable="true"
          data-air-label="Download"
          onClick={onDownload}
          disabled={!hasStrokes}
          title={`Download PNG (${strokeCount} strokes)`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sky-500/15 px-3 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/30 transition-colors hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>PNG</span>
        </button>
      </div>
    </div>
  );
}
