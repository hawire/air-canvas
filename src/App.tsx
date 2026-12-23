import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmClearModal } from './components/ConfirmClearModal';
import { DrawingCanvas, type DrawingCanvasHandle } from './components/DrawingCanvas';
import { GestureGuide } from './components/GestureGuide';
import { Header } from './components/Header';
import { Toolbar } from './components/Toolbar';
import { WebcamPanel } from './components/WebcamPanel';
import { useCamera } from './hooks/useCamera';
import { useCanvasHistory } from './hooks/useCanvasHistory';
import { useHandTracking, type HandFramePayload } from './hooks/useHandTracking';
import { drawHandSkeleton } from './services/handTrackingService';
import type { CanvasBackground, DrawingTool, GestureType } from './types/airCanvas';
import { DEFAULT_BRUSH_SIZE, DEFAULT_COLOR } from './utils/colorPalette';
import { exportStrokesToPng } from './utils/drawingEngine';
import { clamp } from './utils/geometry';

const AIR_DWELL_DURATION_MS = 650;

export default function App() {
  const [tool, setTool] = useState<DrawingTool>('brush');
  const [color, setColor] = useState<string>(DEFAULT_COLOR);
  const [brushSize, setBrushSize] = useState<number>(DEFAULT_BRUSH_SIZE);
  const [background, setBackground] = useState<CanvasBackground>('dark');
  const [showLandmarks, setShowLandmarks] = useState<boolean>(true);
  const [mirrored, setMirrored] = useState<boolean>(true);
  const [isClearModalOpen, setIsClearModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const drawingCanvasRef = useRef<DrawingCanvasHandle | null>(null);
  const previewOverlayRef = useRef<HTMLCanvasElement | null>(null);

  // Refs for zero-re-render global air selection reticle (when index + middle raised)
  const airReticleRef = useRef<HTMLDivElement | null>(null);
  const airReticleLabelRef = useRef<HTMLSpanElement | null>(null);
  const airReticleProgressRef = useRef<SVGCircleElement | null>(null);
  const dwellTargetRef = useRef<HTMLElement | null>(null);
  const dwellStartTimeRef = useRef<number>(0);
  const dwellTriggeredRef = useRef<boolean>(false);

  const showLandmarksRef = useRef(showLandmarks);
  showLandmarksRef.current = showLandmarks;
  const mirroredRef = useRef(mirrored);
  mirroredRef.current = mirrored;
  const activeColorRef = useRef(color);
  activeColorRef.current = color;
  const toolRef = useRef(tool);
  toolRef.current = tool;

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const camera = useCamera();
  const history = useCanvasHistory();

  // Clear air selection dwell state safely
  const resetAirSelection = useCallback(() => {
    if (dwellTargetRef.current) {
      dwellTargetRef.current.removeAttribute('data-air-hover');
      dwellTargetRef.current = null;
    }
    dwellStartTimeRef.current = 0;
    dwellTriggeredRef.current = false;

    if (airReticleRef.current) {
      airReticleRef.current.style.opacity = '0';
    }
    if (airReticleProgressRef.current) {
      airReticleProgressRef.current.style.strokeDashoffset = '113.1';
    }
  }, []);

  // Updates global air-selection cursor when index + middle fingers are raised
  const handleAirPointerMove = useCallback(
    (normX: number, normY: number, gesture: GestureType) => {
      const reticle = airReticleRef.current;
      const progressCircle = airReticleProgressRef.current;
      const labelEl = airReticleLabelRef.current;

      if (!reticle || gesture !== 'select') {
        resetAirSelection();
        return;
      }

      const margin = 0.08;
      const screenX = clamp((normX - margin) / (1 - margin * 2), 0, 1) * window.innerWidth;
      const screenY = clamp((normY - margin) / (1 - margin * 2), 0, 1) * window.innerHeight;

      reticle.style.opacity = '1';
      reticle.style.transform = `translate3d(${screenX}px, ${screenY}px, 0)`;

      const hit = document.elementFromPoint(screenX, screenY);
      const selectable = hit?.closest('[data-air-selectable="true"]') as HTMLElement | null;

      if (selectable && !selectable.hasAttribute('disabled')) {
        const label = selectable.getAttribute('data-air-label') ?? 'Select';
        if (labelEl) {
          labelEl.textContent = label;
          labelEl.style.opacity = '1';
        }

        if (dwellTargetRef.current !== selectable) {
          if (dwellTargetRef.current) {
            dwellTargetRef.current.removeAttribute('data-air-hover');
          }
          selectable.setAttribute('data-air-hover', 'true');
          dwellTargetRef.current = selectable;
          dwellStartTimeRef.current = performance.now();
          dwellTriggeredRef.current = false;
        } else if (!dwellTriggeredRef.current) {
          const elapsed = performance.now() - dwellStartTimeRef.current;
          const progress = clamp(elapsed / AIR_DWELL_DURATION_MS, 0, 1);
          if (progressCircle) {
            progressCircle.style.strokeDashoffset = String(113.1 * (1 - progress));
          }
          if (elapsed >= AIR_DWELL_DURATION_MS) {
            dwellTriggeredRef.current = true;
            selectable.click();
            showToast(`Selected ${label}`);
          }
        }
      } else {
        if (dwellTargetRef.current) {
          dwellTargetRef.current.removeAttribute('data-air-hover');
          dwellTargetRef.current = null;
        }
        dwellTriggeredRef.current = false;
        if (labelEl) {
          labelEl.style.opacity = '0';
        }
        if (progressCircle) {
          progressCircle.style.strokeDashoffset = '113.1';
        }
      }
    },
    [resetAirSelection, showToast]
  );

  // Hot path invoked inside requestAnimationFrame by MediaPipe hook
  const handleHandFrame = useCallback((payload: HandFramePayload) => {
    // 1. Update webcam preview skeleton overlay
    const overlay = previewOverlayRef.current;
    const video = camera.videoRef.current;
    if (overlay) {
      const ctx = overlay.getContext('2d');
      if (ctx) {
        if (video && video.videoWidth > 0 && video.videoHeight > 0) {
          if (overlay.width !== video.videoWidth || overlay.height !== video.videoHeight) {
            overlay.width = video.videoWidth;
            overlay.height = video.videoHeight;
          }
        }
        ctx.clearRect(0, 0, overlay.width, overlay.height);

        if (showLandmarksRef.current && payload.landmarks) {
          drawHandSkeleton(
            ctx,
            payload.landmarks,
            overlay.width,
            overlay.height,
            toolRef.current === 'eraser' ? '#f8fafc' : activeColorRef.current,
            mirroredRef.current
          );
        }
      }
    }

    // 2. Drive drawing canvas directly (zero React re-renders per frame)
    drawingCanvasRef.current?.updateHandFrame(payload.rawIndexTip, payload.gesture);
  }, [camera.videoRef]);

  const handTracking = useHandTracking({
    videoRef: camera.videoRef,
    enabled: camera.isActive,
    onFrame: handleHandFrame,
  });

  const handleToggleCamera = useCallback(() => {
    if (camera.isActive) {
      camera.stopCamera();
      resetAirSelection();
    } else {
      void camera.startCamera();
    }
  }, [camera, resetAirSelection]);

  const handleDownload = useCallback(() => {
    const size = drawingCanvasRef.current?.getSize();
    if (!size || history.strokes.length === 0) return;

    const ok = exportStrokesToPng(history.strokes, size.width, size.height, background);
    if (ok) {
      showToast('PNG downloaded');
    }
  }, [background, history.strokes, showToast]);

  const handleConfirmClear = useCallback(() => {
    history.clear();
    setIsClearModalOpen(false);
    showToast('Canvas cleared');
  }, [history, showToast]);

  // Keyboard shortcuts for Undo / Redo / Tool toggle
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isClearModalOpen) return;
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;

      const isMod = event.metaKey || event.ctrlKey;
      if (isMod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          history.redo();
        } else {
          history.undo();
        }
      } else if (isMod && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        history.redo();
      } else if (!isMod && event.key.toLowerCase() === 'b') {
        setTool('brush');
      } else if (!isMod && event.key.toLowerCase() === 'e') {
        setTool('eraser');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [history, isClearModalOpen]);

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0d11] text-slate-100">
      <Header
        cameraStatus={camera.status}
        tracking={handTracking.snapshot}
        hasStrokes={history.strokeCount > 0}
        onToggleCamera={handleToggleCamera}
        onDownload={handleDownload}
      />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:gap-5">
        {/* Left / Main Column: Toolbar + Central Drawing Canvas */}
        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          <Toolbar
            tool={tool}
            color={color}
            brushSize={brushSize}
            background={background}
            canUndo={history.canUndo}
            canRedo={history.canRedo}
            hasStrokes={history.strokeCount > 0}
            strokeCount={history.strokeCount}
            onToolChange={setTool}
            onColorChange={setColor}
            onBrushSizeChange={setBrushSize}
            onBackgroundChange={setBackground}
            onUndo={history.undo}
            onRedo={history.redo}
            onRequestClear={() => setIsClearModalOpen(true)}
            onDownload={handleDownload}
          />

          <DrawingCanvas
            ref={drawingCanvasRef}
            strokes={history.strokes}
            tool={tool}
            color={color}
            brushSize={brushSize}
            background={background}
            mirrored={mirrored}
            cameraActive={camera.isActive}
            onCommitStroke={history.commitStroke}
            onStartCamera={() => void camera.startCamera()}
            onAirPointerMove={handleAirPointerMove}
          />

          {/* Quiet studio footer line */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums text-slate-400">
                {history.strokeCount} {history.strokeCount === 1 ? 'stroke' : 'strokes'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {tool === 'eraser' ? 'Eraser' : 'Brush'}{' '}
                <span className="font-mono tabular-nums">{brushSize}px</span>
              </span>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline">
                Shortcuts: B brush, E eraser, Ctrl/Cmd+Z undo
              </span>
            </div>
            <span>Hand tracking runs locally in your browser</span>
          </div>
        </div>

        {/* Right Sidebar: Webcam Preview + Gesture Guide */}
        <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[310px] xl:w-[340px]">
          <WebcamPanel
            videoRef={camera.videoRef}
            overlayCanvasRef={previewOverlayRef}
            cameraStatus={camera.status}
            cameraError={camera.error}
            modelStatus={handTracking.modelStatus}
            modelError={handTracking.modelError}
            tracking={handTracking.snapshot}
            showLandmarks={showLandmarks}
            mirrored={mirrored}
            onStartCamera={() => void camera.startCamera()}
            onStopCamera={camera.stopCamera}
            onToggleLandmarks={() => setShowLandmarks((prev) => !prev)}
            onToggleMirror={() => setMirrored((prev) => !prev)}
          />

          <GestureGuide
            activeGesture={handTracking.snapshot.gesture}
            isTracking={camera.isActive && handTracking.snapshot.handDetected}
          />
        </aside>
      </main>

      {/* Global floating air-selection dwell reticle (driven directly via DOM refs) */}
      <div
        ref={airReticleRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-50 -ml-6 -mt-6 flex flex-col items-center opacity-0 transition-opacity duration-100"
      >
        <div className="relative flex h-12 w-12 items-center justify-center">
          <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44">
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="rgba(18, 21, 28, 0.55)"
              stroke="rgba(167, 139, 250, 0.45)"
              strokeWidth="2.5"
            />
            <circle
              ref={airReticleProgressRef}
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="#a78bfa"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="113.1"
              strokeDashoffset="113.1"
            />
          </svg>
          <span className="absolute h-2 w-2 rounded-full bg-violet-300" />
        </div>
        <span
          ref={airReticleLabelRef}
          className="mt-1 whitespace-nowrap rounded-md bg-[#12151c]/95 px-2 py-0.5 text-[11px] font-medium text-violet-200 opacity-0 shadow-lg ring-1 ring-violet-400/30 transition-opacity"
        />
      </div>

      {/* Transient non-blocking confirmation toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-white/[0.12] bg-[#161a24]/95 px-3.5 py-2 text-xs font-medium text-slate-100 shadow-xl backdrop-blur-md"
        >
          {toastMessage}
        </div>
      )}

      <ConfirmClearModal
        isOpen={isClearModalOpen}
        strokeCount={history.strokeCount}
        onCancel={() => setIsClearModalOpen(false)}
        onConfirm={handleConfirmClear}
      />
    </div>
  );
}
