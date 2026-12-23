import type { NormalizedLandmark, Point } from '../types/airCanvas';

export function distance2D(a: Point | NormalizedLandmark, b: Point | NormalizedLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function distance3D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Maps a normalized camera landmark coordinate into canvas pixel space
 * with optional mirroring and comfortable reach padding so edges are easy to hit.
 */
export function mapLandmarkToCanvas(
  landmark: Point,
  canvasWidth: number,
  canvasHeight: number,
  mirrored: boolean,
  marginX = 0.08,
  marginY = 0.08
): Point {
  const rawX = mirrored ? 1 - landmark.x : landmark.x;
  const rawY = landmark.y;

  const normX = clamp((rawX - marginX) / (1 - marginX * 2), 0, 1);
  const normY = clamp((rawY - marginY) / (1 - marginY * 2), 0, 1);

  return {
    x: normX * canvasWidth,
    y: normY * canvasHeight,
  };
}

/**
 * Adaptive exponential moving average smoother.
 * Slow movements get stronger damping to eliminate webcam jitter;
 * rapid sweeps pass through with minimal latency.
 */
export class AdaptivePointSmoother {
  private lastPoint: Point | null = null;
  private minAlpha: number;
  private maxAlpha: number;
  private speedScale: number;

  constructor(minAlpha = 0.18, maxAlpha = 0.72, speedScale = 45) {
    this.minAlpha = minAlpha;
    this.maxAlpha = maxAlpha;
    this.speedScale = speedScale;
  }

  public smooth(point: Point): Point {
    if (!this.lastPoint) {
      this.lastPoint = { x: point.x, y: point.y };
      return { ...this.lastPoint };
    }

    const dist = distance2D(this.lastPoint, point);
    const ratio = clamp(dist / this.speedScale, 0, 1);
    const alpha = this.minAlpha + (this.maxAlpha - this.minAlpha) * ratio;

    const smoothed: Point = {
      x: this.lastPoint.x + alpha * (point.x - this.lastPoint.x),
      y: this.lastPoint.y + alpha * (point.y - this.lastPoint.y),
    };

    this.lastPoint = smoothed;
    return { ...smoothed };
  }

  public reset(): void {
    this.lastPoint = null;
  }
}

export function createStrokeId(): string {
  return `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
