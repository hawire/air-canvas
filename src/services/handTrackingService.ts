import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { NormalizedLandmark } from '../types/airCanvas';

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const HAND_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export const HAND_CONNECTIONS: Array<[number, number]> = HandLandmarker.HAND_CONNECTIONS.map(
  (conn) => [conn.start, conn.end]
);

let sharedLandmarker: HandLandmarker | null = null;
let loadPromise: Promise<HandLandmarker> | null = null;

async function createLandmarkerInstance(delegate: 'GPU' | 'CPU'): Promise<HandLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
  return HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: HAND_LANDMARKER_MODEL_URL,
      delegate,
    },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.55,
    minTrackingConfidence: 0.5,
  });
}

export async function getHandLandmarker(): Promise<HandLandmarker> {
  if (sharedLandmarker) {
    return sharedLandmarker;
  }

  if (!loadPromise) {
    loadPromise = (async () => {
      try {
        const instance = await createLandmarkerInstance('GPU');
        sharedLandmarker = instance;
        return instance;
      } catch (gpuError) {
        console.warn('GPU delegate failed for HandLandmarker, falling back to CPU:', gpuError);
        const instance = await createLandmarkerInstance('CPU');
        sharedLandmarker = instance;
        return instance;
      }
    })().catch((err) => {
      loadPromise = null;
      throw err;
    });
  }

  return loadPromise;
}

export function detectHandFrame(
  landmarker: HandLandmarker,
  video: HTMLVideoElement,
  timestampMs: number
): HandLandmarkerResult | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }
  return landmarker.detectForVideo(video, timestampMs);
}

export function disposeHandLandmarker(): void {
  if (sharedLandmarker) {
    sharedLandmarker.close();
    sharedLandmarker = null;
  }
  loadPromise = null;
}

/**
 * Renders MediaPipe 21 landmarks and skeleton connections onto the preview overlay canvas.
 */
export function drawHandSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  width: number,
  height: number,
  activeColor: string,
  mirrored: boolean
): void {
  const toX = (x: number) => (mirrored ? (1 - x) * width : x * width);
  const toY = (y: number) => y * height;

  ctx.save();
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';

  for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
    const start = landmarks[startIdx];
    const end = landmarks[endIdx];
    if (!start || !end) continue;
    ctx.beginPath();
    ctx.moveTo(toX(start.x), toY(start.y));
    ctx.lineTo(toX(end.x), toY(end.y));
    ctx.stroke();
  }

  landmarks.forEach((lm, idx) => {
    const x = toX(lm.x);
    const y = toY(lm.y);
    const isIndexTip = idx === 8;
    const isMiddleTip = idx === 12;
    const isFingertip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;

    ctx.beginPath();
    if (isIndexTip) {
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = activeColor;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    } else if (isMiddleTip) {
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fill();
    } else if (isFingertip) {
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.fill();
    } else {
      ctx.arc(x, y, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.fill();
    }
  });

  ctx.restore();
}
