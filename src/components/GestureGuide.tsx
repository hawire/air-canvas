import { Hand, MousePointer2, Pause, Square } from 'lucide-react';
import type { GestureInfo, GestureType } from '../types/airCanvas';
import { GESTURE_GUIDE } from '../utils/colorPalette';

interface GestureGuideProps {
  activeGesture: GestureType;
  isTracking: boolean;
}

const GESTURE_ICONS: Record<GestureInfo['id'], React.ComponentType<{ className?: string }>> = {
  draw: MousePointer2,
  select: Hand,
  stop: Square,
  pause: Pause,
};

const GESTURE_ACTIVE_STYLES: Record<GestureInfo['id'], string> = {
  draw: 'bg-sky-500/12 border-sky-400/35 text-sky-300',
  select: 'bg-violet-500/12 border-violet-400/35 text-violet-300',
  stop: 'bg-rose-500/12 border-rose-400/35 text-rose-300',
  pause: 'bg-amber-500/12 border-amber-400/35 text-amber-300',
};

const GESTURE_ICON_COLORS: Record<GestureInfo['id'], string> = {
  draw: 'text-sky-400',
  select: 'text-violet-400',
  stop: 'text-rose-400',
  pause: 'text-amber-400',
};

export function GestureGuide({ activeGesture, isTracking }: GestureGuideProps) {
  return (
    <section
      aria-label="Gesture controls"
      className="rounded-2xl border border-white/[0.07] bg-[#12151c] p-4"
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-sm font-semibold text-slate-100">
          Gesture Controls
        </h2>
        <span className="text-[11px] text-slate-500">
          {isTracking ? 'Live match' : 'Reference'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        {GESTURE_GUIDE.map((item) => {
          const Icon = GESTURE_ICONS[item.id];
          const isActive = isTracking && activeGesture === item.id;

          return (
            <div
              key={item.id}
              className={`flex items-start gap-3 rounded-xl border p-2.5 transition-colors duration-150 ${
                isActive
                  ? GESTURE_ACTIVE_STYLES[item.id]
                  : 'border-white/[0.05] bg-white/[0.02] text-slate-300'
              }`}
            >
              <div
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/30 ${
                  isActive ? GESTURE_ICON_COLORS[item.id] : 'text-slate-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-xs font-semibold text-slate-100">
                    {item.label}
                  </span>
                  <span className="hidden truncate text-[11px] text-slate-400 xl:inline">
                    {item.shortLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                  {item.instruction}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
