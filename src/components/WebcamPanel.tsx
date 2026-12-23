import {
  AlertCircle,
  Camera,
  CameraOff,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type {
  CameraErrorInfo,
  CameraStatus,
  ModelStatus,
  TrackingSnapshot,
} from '../types/airCanvas';
import { GESTURE_DISPLAY_MAP } from '../utils/colorPalette';

interface WebcamPanelProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  cameraStatus: CameraStatus;
  cameraError: CameraErrorInfo | null;
  modelStatus: ModelStatus;
  modelError: string | null;
  tracking: TrackingSnapshot;
  showLandmarks: boolean;
  mirrored: boolean;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onToggleLandmarks: () => void;
  onToggleMirror: () => void;
}

export function WebcamPanel({
  videoRef,
  overlayCanvasRef,
  cameraStatus,
  cameraError,
  modelStatus,
  modelError,
  tracking,
  showLandmarks,
  mirrored,
  onStartCamera,
  onStopCamera,
  onToggleLandmarks,
  onToggleMirror,
}: WebcamPanelProps) {
  const isActive = cameraStatus === 'active';
  const isRequesting = cameraStatus === 'requesting';
  const gestureMeta = GESTURE_DISPLAY_MAP[tracking.gesture] ?? GESTURE_DISPLAY_MAP.none;

  return (
    <section
      aria-label="Webcam preview"
      className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#12151c]"
    >
      {/* Header row */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Camera View
          </h2>
          <p className="truncate text-[11px] text-slate-500">
            {isActive
              ? tracking.handDetected
                ? `${gestureMeta.label} · ${tracking.handedness ?? 'Hand'}`
                : modelStatus === 'loading'
                  ? 'Initializing MediaPipe...'
                  : 'Raise one hand in view'
              : 'Local webcam processing'}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleLandmarks}
            title={showLandmarks ? 'Hide hand landmarks' : 'Show hand landmarks'}
            aria-label={showLandmarks ? 'Hide hand landmarks' : 'Show hand landmarks'}
            aria-pressed={showLandmarks}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              showLandmarks
                ? 'border-white/[0.12] bg-white/[0.08] text-sky-400'
                : 'border-transparent text-slate-500 hover:bg-white/[0.05] hover:text-slate-300'
            }`}
          >
            {showLandmarks ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onToggleMirror}
            title={mirrored ? 'Disable mirror' : 'Mirror camera'}
            aria-label={mirrored ? 'Disable mirror' : 'Mirror camera'}
            aria-pressed={mirrored}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              mirrored
                ? 'border-white/[0.12] bg-white/[0.08] text-sky-400'
                : 'border-transparent text-slate-500 hover:bg-white/[0.05] hover:text-slate-300'
            }`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Video container */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#090b0f]">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            isActive ? 'opacity-100' : 'opacity-0'
          } ${mirrored ? '-scale-x-100' : ''}`}
        />

        {/* MediaPipe 21-landmark skeleton canvas */}
        <canvas
          ref={overlayCanvasRef}
          className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-150 ${
            isActive && showLandmarks ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Active subtle gesture scrim bottom bar */}
        {isActive && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pt-6 pb-2.5 text-[11px] font-medium">
            <span className="text-slate-200">
              {tracking.handDetected ? gestureMeta.label : 'No hand in frame'}
            </span>
            {tracking.fps > 0 && (
              <span className="font-mono tabular-nums text-slate-300">
                {tracking.fps} FPS
              </span>
            )}
          </div>
        )}

        {/* Loading model overlay */}
        {isActive && modelStatus === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090b0f]/70 px-4 text-center backdrop-blur-xs">
            <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
            <p className="mt-2.5 text-xs font-medium text-slate-200">
              Loading hand landmarker
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Runs locally in your browser
            </p>
          </div>
        )}

        {/* Model error overlay */}
        {isActive && modelStatus === 'error' && modelError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090b0f]/90 px-4 text-center">
            <AlertCircle className="h-6 w-6 text-rose-400" />
            <p className="mt-2 text-xs font-semibold text-slate-100">
              Tracking model unavailable
            </p>
            <p className="mt-1 max-w-[240px] text-[11px] leading-relaxed text-slate-400">
              {modelError}
            </p>
            <button
              type="button"
              onClick={onStopCamera}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/[0.1] cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Stop & Retry</span>
            </button>
          </div>
        )}

        {/* Idle / permission / error states */}
        {!isActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            {cameraError ? (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-100">
                  {cameraError.title}
                </p>
                <p className="mt-1 max-w-[230px] text-[11px] leading-relaxed text-slate-400">
                  {cameraError.message}
                </p>
                {cameraStatus !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={onStartCamera}
                    className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-white cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retry Camera</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/[0.05] text-slate-400 ring-1 ring-white/[0.08]">
                  {isRequesting ? (
                    <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
                  ) : (
                    <Camera className="h-5 w-5" />
                  )}
                </div>
                <p className="mt-3 text-xs font-medium text-slate-200">
                  {isRequesting ? 'Waiting for permission' : 'Webcam is paused'}
                </p>
                <p className="mt-1 max-w-[210px] text-[11px] leading-relaxed text-slate-500">
                  {isRequesting
                    ? 'Allow camera access in your browser prompt.'
                    : 'Enable your camera to draw in the air with your index finger.'}
                </p>
                {!isRequesting && (
                  <button
                    type="button"
                    onClick={onStartCamera}
                    className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-white cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Enable Camera</span>
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Footer action strip */}
      <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-4 py-2.5 text-[11px] text-slate-500">
        <span>{mirrored ? 'Mirrored' : 'Normal'} · {showLandmarks ? 'Landmarks on' : 'Landmarks off'}</span>
        {isActive && (
          <button
            type="button"
            onClick={onStopCamera}
            className="inline-flex items-center gap-1 font-medium text-slate-300 transition-colors hover:text-rose-300 cursor-pointer"
          >
            <CameraOff className="h-3 w-3" />
            <span>Stop</span>
          </button>
        )}
      </div>
    </section>
  );
}
