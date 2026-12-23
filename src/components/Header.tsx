import { Camera, CameraOff, Download, Loader2, PenTool } from 'lucide-react';
import type { CameraStatus, TrackingSnapshot } from '../types/airCanvas';
import { GESTURE_DISPLAY_MAP } from '../utils/colorPalette';

interface HeaderProps {
  cameraStatus: CameraStatus;
  tracking: TrackingSnapshot;
  hasStrokes: boolean;
  onToggleCamera: () => void;
  onDownload: () => void;
}

export function Header({
  cameraStatus,
  tracking,
  hasStrokes,
  onToggleCamera,
  onDownload,
}: HeaderProps) {
  const isRequesting = cameraStatus === 'requesting';
  const isCameraActive = cameraStatus === 'active';

  const statusLabel = (() => {
    if (cameraStatus === 'requesting') return 'Requesting camera';
    if (cameraStatus === 'denied') return 'Camera permission denied';
    if (cameraStatus === 'unsupported') return 'Camera unsupported';
    if (cameraStatus === 'error') return 'Camera unavailable';
    if (!isCameraActive) return 'Camera off';
    if (tracking.trackingState === 'loading') return 'Loading hand tracker';
    if (tracking.trackingState === 'error') return 'Tracker error';
    if (tracking.handDetected) {
      const gestureMeta = GESTURE_DISPLAY_MAP[tracking.gesture] ?? GESTURE_DISPLAY_MAP.none;
      return `${gestureMeta.label} · ${tracking.handedness ?? 'Hand'} detected`;
    }
    return 'Searching for hand';
  })();

  const statusAccent = (() => {
    if (cameraStatus === 'denied' || cameraStatus === 'error' || tracking.trackingState === 'error') {
      return 'text-rose-400';
    }
    if (isCameraActive && tracking.handDetected) {
      if (tracking.gesture === 'draw') return 'text-sky-400';
      if (tracking.gesture === 'select') return 'text-violet-400';
      if (tracking.gesture === 'stop') return 'text-rose-400';
      if (tracking.gesture === 'pause') return 'text-amber-400';
      return 'text-emerald-400';
    }
    if (isCameraActive && tracking.trackingState === 'loading') return 'text-amber-300';
    return 'text-slate-400';
  })();

  return (
    <header className="sticky top-0 z-30 h-15 border-b border-white/[0.07] bg-[#0b0d11]/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: Brand wordmark */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] ring-1 ring-white/[0.1]">
            <PenTool className="h-4 w-4 text-sky-400" strokeWidth={2} />
          </div>
          <span className="font-display text-[17px] font-semibold tracking-tight text-slate-50">
            Air Canvas
          </span>
        </div>

        {/* Zone 2: Live hand-tracking status readout (unboxed clean typography) */}
        <div className="hidden items-center gap-3 text-xs md:flex">
          <span className={`font-medium transition-colors whitespace-nowrap ${statusAccent}`}>
            {statusLabel}
          </span>
          {isCameraActive && tracking.fps > 0 && (
            <>
              <span className="text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-400 whitespace-nowrap">
                {tracking.fps} FPS
              </span>
            </>
          )}
        </div>

        {/* Zone 3: Primary camera action + compact export */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onDownload}
            disabled={!hasStrokes}
            title="Download drawing as PNG"
            className="hidden items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export PNG</span>
          </button>

          <button
            type="button"
            onClick={onToggleCamera}
            disabled={isRequesting || cameraStatus === 'unsupported'}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
              isCameraActive
                ? 'border border-white/[0.14] bg-white/[0.08] text-slate-100 hover:bg-rose-500/20 hover:border-rose-400/30 hover:text-rose-200'
                : 'bg-slate-100 text-slate-950 hover:bg-white active:scale-[0.98]'
            }`}
          >
            {isRequesting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isCameraActive ? (
              <CameraOff className="h-3.5 w-3.5" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
            <span>
              {isRequesting
                ? 'Starting...'
                : isCameraActive
                  ? 'Stop Camera'
                  : 'Start Camera'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
