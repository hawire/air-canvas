import type { ColorSwatch, GestureInfo } from '../types/airCanvas';

export const COLOR_PALETTE: ColorSwatch[] = [
  { id: 'ivory', name: 'Ivory White', hex: '#f8fafc' },
  { id: 'sky', name: 'Studio Blue', hex: '#38bdf8' },
  { id: 'cobalt', name: 'Cobalt', hex: '#3b82f6' },
  { id: 'violet', name: 'Iris', hex: '#a78bfa' },
  { id: 'rose', name: 'Coral Rose', hex: '#fb7185' },
  { id: 'amber', name: 'Warm Amber', hex: '#fbbf24' },
  { id: 'mint', name: 'Seafoam', hex: '#34d399' },
  { id: 'slate', name: 'Graphite', hex: '#1e293b' },
];

export const BRUSH_SIZE_PRESETS = [4, 8, 16, 28, 42] as const;

export const MIN_BRUSH_SIZE = 2;
export const MAX_BRUSH_SIZE = 64;
export const DEFAULT_BRUSH_SIZE = 8;
export const DEFAULT_COLOR = '#38bdf8';

export const GESTURE_GUIDE: GestureInfo[] = [
  {
    id: 'draw',
    label: 'Draw',
    shortLabel: 'Index finger',
    instruction: 'Raise index finger, fold others',
  },
  {
    id: 'select',
    label: 'Select',
    shortLabel: 'Index + middle',
    instruction: 'Raise two fingers to hover & pick tools',
  },
  {
    id: 'stop',
    label: 'Stop',
    shortLabel: 'Closed fist',
    instruction: 'Close all fingers to end the stroke',
  },
  {
    id: 'pause',
    label: 'Pause',
    shortLabel: 'Open palm',
    instruction: 'Open all five fingers to pause drawing',
  },
];

export const GESTURE_DISPLAY_MAP: Record<string, { label: string; color: string }> = {
  none: { label: 'No gesture', color: '#94a3b8' },
  draw: { label: 'Drawing', color: '#38bdf8' },
  select: { label: 'Selection', color: '#a78bfa' },
  stop: { label: 'Stopped', color: '#fb7185' },
  pause: { label: 'Paused', color: '#fbbf24' },
};
