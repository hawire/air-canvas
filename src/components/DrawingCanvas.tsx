import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Camera, PenTool } from 'lucide-react';
import type {
  CanvasBackground,
  DrawingTool,
  GestureType,
  Point,
  Stroke,
} from '../types/airCanvas';
import { drawStroke, renderAllStrokes } from '../utils/drawingEngine';
import {
  AdaptivePointSmoother,
  createStrokeId,
  distance2D,
  mapLandmarkToCanvas,
} from '../utils/geometry';

export interface DrawingCanvasHandle {
  updateHandFrame: (rawIndexTip: Point | null, gesture: GestureType) => void;
  getSize: () => { width: number; height: number };
}

interface DrawingCanvasProps {
  strokes: Stroke[];
  tool: DrawingTool;
  color: string;
  brushSize: number;
  background: CanvasBackground;
  mirrored: boolean;
  cameraActive: boolean;
  onCommitStroke: (stroke: Stroke) => void;
  onStartCamera: () => void;
  onAirPointerMove?: (normX: number, normY: number, gesture: GestureType) => void;
}

const MIN_POINT_DISTANCE = 2.5;

export const DrawingCanvas = forwardRef<DrawingCanvasHandle, DrawingCanvasProps>(
  function DrawingCanvas(
    {
      strokes,
      tool,
      color,
      brushSize,
      background,
      mirrored,
      cameraActive,
      onCommitStroke,
      onStartCamera,
      onAirPointerMove,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
    const strokesRef = useRef<Stroke[]>(strokes);
    strokesRef.current = strokes;

    // Flipped only when a stroke starts/ends (never per frame) to hide empty prompt immediately
    const [hasActiveStroke, setHasActiveStroke] = useState(false);

    // Mutable drawing state refs (updated at 60fps without triggering React re-renders)
    const activeStrokeRef = useRef<Stroke | null>(null);
    const isPointerDrawingRef = useRef(false);
    const smootherRef = useRef(new AdaptivePointSmoother(0.22, 0.78, 38));
    const cursorRef = useRef<{ point: Point | null; gesture: GestureType }>({
      point: null,
      gesture: 'none',
    });

    const toolRef = useRef(tool);
    toolRef.current = tool;
    const colorRef = useRef(color);
    colorRef.current = color;
    const brushSizeRef = useRef(brushSize);
    brushSizeRef.current = brushSize;
    const mirroredRef = useRef(mirrored);
    mirroredRef.current = mirrored;
    const onCommitStrokeRef = useRef(onCommitStroke);
    onCommitStrokeRef.current = onCommitStroke;
    const onAirPointerMoveRef = useRef(onAirPointerMove);
    onAirPointerMoveRef.current = onAirPointerMove;

    const redrawBase = useCallback(() => {
      const canvas = baseCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderAllStrokes(ctx, strokesRef.current, sizeRef.current.width, sizeRef.current.height);
    }, []);

    const redrawOverlay = useCallback(() => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width, height, dpr } = sizeRef.current;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Draw active brush stroke live preview (eraser previews as soft dashed trail)
      const active = activeStrokeRef.current;
      if (active && active.points.length > 0) {
        if (active.tool === 'eraser') {
          ctx.save();
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
          ctx.lineWidth = active.size;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(active.points[0].x, active.points[0].y);
          for (let i = 1; i < active.points.length; i += 1) {
            ctx.lineTo(active.points[i].x, active.points[i].y);
          }
          ctx.stroke();
          ctx.restore();
        } else {
          drawStroke(ctx, active);
        }
      }

      // Draw crisp fingertip reticle overlay
      const { point, gesture } = cursorRef.current;
      if (point && gesture !== 'none') {
        const radius = Math.max(brushSizeRef.current / 2, 6);
        ctx.save();

        if (gesture === 'draw') {
          if (toolRef.current === 'eraser') {
            ctx.beginPath();
            ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = 'rgba(248, 250, 252, 0.14)';
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(point.x, point.y, radius + 3, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(point.x, point.y, Math.max(radius * 0.72, 4), 0, Math.PI * 2);
            ctx.fillStyle = colorRef.current;
            ctx.fill();
          }
        } else if (gesture === 'select') {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 12, 0, Math.PI * 2);
          ctx.strokeStyle = '#a78bfa';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = '#ddd6fe';
          ctx.fill();
        } else if (gesture === 'pause') {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
        } else if (gesture === 'stop') {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        ctx.restore();
      }

      ctx.restore();
      void width;
      void height;
    }, []);

    const finalizeActiveStroke = useCallback(() => {
      const active = activeStrokeRef.current;
      if (!active) return;

      activeStrokeRef.current = null;
      smootherRef.current.reset();
      setHasActiveStroke(false);

      if (active.points.length > 0) {
        onCommitStrokeRef.current(active);
      }
      redrawOverlay();
    }, [redrawOverlay]);

    const applyEraserLivePreview = useCallback((point: Point, isFirstPoint: boolean) => {
      const canvas = baseCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const active = activeStrokeRef.current;
      if (!active || active.tool !== 'eraser' || active.points.length === 0) return;

      ctx.save();
      ctx.setTransform(sizeRef.current.dpr, 0, 0, sizeRef.current.dpr, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,1)';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = active.size;

      if (isFirstPoint) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, active.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const prev = active.points[active.points.length - 1];
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
      }
      ctx.restore();
    }, []);

    const appendPointToStroke = useCallback(
      (point: Point) => {
        if (!activeStrokeRef.current) {
          activeStrokeRef.current = {
            id: createStrokeId(),
            tool: toolRef.current,
            color: colorRef.current,
            size: brushSizeRef.current,
            points: [point],
          };
          setHasActiveStroke(true);
          if (toolRef.current === 'eraser') {
            applyEraserLivePreview(point, true);
          }
          redrawOverlay();
          return;
        }

        const current = activeStrokeRef.current;
        const last = current.points[current.points.length - 1];
        if (!last || distance2D(last, point) >= MIN_POINT_DISTANCE) {
          if (current.tool === 'eraser') {
            applyEraserLivePreview(point, false);
          }
          current.points.push(point);
          redrawOverlay();
        }
      },
      [applyEraserLivePreview, redrawOverlay]
    );

    // Imperative API invoked directly from MediaPipe requestAnimationFrame loop
    useImperativeHandle(
      ref,
      () => ({
        getSize: () => ({
          width: sizeRef.current.width,
          height: sizeRef.current.height,
        }),
        updateHandFrame: (rawIndexTip: Point | null, gesture: GestureType) => {
          const { width, height } = sizeRef.current;

          if (!rawIndexTip || gesture === 'none' || width === 0 || height === 0) {
            // Hand disappeared or inactive: immediately end stroke so no stray lines appear
            if (!isPointerDrawingRef.current) {
              finalizeActiveStroke();
            }
            cursorRef.current = { point: null, gesture: 'none' };
            onAirPointerMoveRef.current?.(0, 0, 'none');
            redrawOverlay();
            return;
          }

          const mirroredX = mirroredRef.current ? 1 - rawIndexTip.x : rawIndexTip.x;
          onAirPointerMoveRef.current?.(mirroredX, rawIndexTip.y, gesture);

          const mapped = mapLandmarkToCanvas(
            rawIndexTip,
            width,
            height,
            mirroredRef.current,
            0.09,
            0.09
          );
          const smoothed = smootherRef.current.smooth(mapped);

          cursorRef.current = { point: smoothed, gesture };

          if (gesture === 'draw') {
            appendPointToStroke(smoothed);
          } else {
            if (!isPointerDrawingRef.current) {
              finalizeActiveStroke();
            } else {
              redrawOverlay();
            }
          }
        },
      }),
      [appendPointToStroke, finalizeActiveStroke, redrawOverlay]
    );

    // Redraw committed strokes whenever history changes
    useEffect(() => {
      redrawBase();
    }, [strokes, redrawBase]);

    // Resize both canvases cleanly to match container dimensions & device pixel ratio
    useEffect(() => {
      const container = containerRef.current;
      const baseCanvas = baseCanvasRef.current;
      const overlayCanvas = overlayCanvasRef.current;
      if (!container || !baseCanvas || !overlayCanvas) return;

      const resize = () => {
        const rect = container.getBoundingClientRect();
        const width = Math.max(Math.floor(rect.width), 1);
        const height = Math.max(Math.floor(rect.height), 1);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        sizeRef.current = { width, height, dpr };

        baseCanvas.width = Math.floor(width * dpr);
        baseCanvas.height = Math.floor(height * dpr);
        overlayCanvas.width = Math.floor(width * dpr);
        overlayCanvas.height = Math.floor(height * dpr);

        redrawBase();
        redrawOverlay();
      };

      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(container);
      return () => observer.disconnect();
    }, [redrawBase, redrawOverlay]);

    // Direct mouse/touch drawing handlers (uses the exact same smooth stroke engine)
    const getLocalPointerPoint = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
      const rect = event.currentTarget.getBoundingClientRect();
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    };

    const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      event.currentTarget.setPointerCapture(event.pointerId);
      isPointerDrawingRef.current = true;
      smootherRef.current.reset();
      const point = getLocalPointerPoint(event);
      appendPointToStroke(point);
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isPointerDrawingRef.current) return;
      const point = getLocalPointerPoint(event);
      appendPointToStroke(point);
    };

    const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isPointerDrawingRef.current) return;
      isPointerDrawingRef.current = false;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      finalizeActiveStroke();
    };

    const surfaceClasses =
      background === 'light'
        ? 'bg-[#f8fafc] studio-dot-grid-light'
        : background === 'transparent'
          ? 'studio-checkerboard bg-[#0e1116]'
          : 'bg-[#101319] studio-dot-grid';

    const showEmptyHint = strokes.length === 0 && !hasActiveStroke;

    return (
      <div
        ref={containerRef}
        className={`relative min-h-[380px] w-full flex-1 overflow-hidden rounded-2xl border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-colors duration-200 sm:min-h-[480px] lg:min-h-[560px] ${surfaceClasses}`}
      >
        {/* Empty canvas guidance overlay (auto-hides once user draws) */}
        {showEmptyHint && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div
              className={`max-w-sm ${background === 'light' ? 'text-slate-700' : 'text-slate-300'}`}
            >
              <div
                className={`mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border ${
                  background === 'light'
                    ? 'border-slate-300/80 bg-white/80 text-sky-600'
                    : 'border-white/[0.08] bg-white/[0.04] text-sky-400'
                }`}
              >
                <PenTool className="h-5 w-5" />
              </div>
              <p
                className={`font-display text-base font-semibold ${
                  background === 'light' ? 'text-slate-900' : 'text-slate-100'
                }`}
              >
                {cameraActive ? 'Raise your index finger to draw' : 'Ready to draw in the air'}
              </p>
              <p
                className={`mt-1.5 text-xs leading-relaxed ${
                  background === 'light' ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                {cameraActive
                  ? 'Keep other fingers folded to sketch smoothly. Use a closed fist or open palm anytime to pause.'
                  : 'Start your webcam to track your hand locally in the browser, or draw directly with your mouse or touch.'}
              </p>
              {!cameraActive && (
                <button
                  type="button"
                  onClick={onStartCamera}
                  className="pointer-events-auto mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-950 shadow-sm transition-colors hover:bg-white cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Start Camera</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Layer 1: Committed vector strokes */}
        <canvas
          ref={baseCanvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {/* Layer 2: Active stroke, fingertip reticle & pointer drawing surface */}
        <canvas
          ref={overlayCanvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="absolute inset-0 h-full w-full touch-none cursor-crosshair"
        />
      </div>
    );
  }
);
