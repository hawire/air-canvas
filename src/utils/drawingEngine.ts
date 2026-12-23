import type { CanvasBackground, Stroke } from '../types/airCanvas';

export function getBackgroundFill(background: CanvasBackground): string | null {
  if (background === 'dark') {
    return '#101319';
  }
  if (background === 'light') {
    return '#f8fafc';
  }
  return null;
}

/**
 * Renders a single smooth stroke onto a 2D context using quadratic Bezier
 * interpolation between consecutive midpoints.
 */
export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  const { points, color, size, tool } = stroke;
  if (points.length === 0) {
    return;
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size;

  if (tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
  }

  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  if (points.length === 2) {
    ctx.lineTo(points[1].x, points[1].y);
  } else {
    for (let i = 1; i < points.length - 1; i += 1) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  ctx.stroke();
  ctx.restore();
}

/**
 * Clears and redraws all committed strokes onto a context sized to logical CSS dimensions.
 */
export function renderAllStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  width: number,
  height: number
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();

  const dpr = ctx.canvas.width / Math.max(width, 1);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let i = 0; i < strokes.length; i += 1) {
    drawStroke(ctx, strokes[i]);
  }
  ctx.restore();
}

/**
 * Exports the drawing strokes as a high-resolution PNG download respecting the chosen background.
 */
export function exportStrokesToPng(
  strokes: Stroke[],
  width: number,
  height: number,
  background: CanvasBackground
): boolean {
  if (width <= 0 || height <= 0) {
    return false;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const strokeCanvas = document.createElement('canvas');
  strokeCanvas.width = Math.round(width * dpr);
  strokeCanvas.height = Math.round(height * dpr);

  const strokeCtx = strokeCanvas.getContext('2d');
  if (!strokeCtx) {
    return false;
  }

  strokeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const stroke of strokes) {
    drawStroke(strokeCtx, stroke);
  }

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = strokeCanvas.width;
  exportCanvas.height = strokeCanvas.height;
  const exportCtx = exportCanvas.getContext('2d');
  if (!exportCtx) {
    return false;
  }

  const bgFill = getBackgroundFill(background);
  if (bgFill) {
    exportCtx.fillStyle = bgFill;
    exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  }

  exportCtx.drawImage(strokeCanvas, 0, 0);

  const dataUrl = exportCanvas.toDataURL('image/png');
  const link = document.createElement('a');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  link.download = `air-canvas-${timestamp}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return true;
}
