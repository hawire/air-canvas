import type {
  FingerStates,
  GestureResult,
  GestureType,
  NormalizedLandmark,
} from '../types/airCanvas';
import { distance2D } from '../utils/geometry';

// Landmark indices from MediaPipe 21-point hand topology
const WRIST = 0;
const THUMB_MCP = 2;
const THUMB_IP = 3;
const THUMB_TIP = 4;
const INDEX_MCP = 5;
const INDEX_PIP = 6;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;
const MIDDLE_PIP = 10;
const MIDDLE_TIP = 12;
const RING_MCP = 13;
const RING_PIP = 14;
const RING_TIP = 16;
const PINKY_MCP = 17;
const PINKY_PIP = 18;
const PINKY_TIP = 20;

/**
 * Determines whether a non-thumb finger is extended using radial distance
 * from the wrist relative to its PIP joint. Rotation-invariant.
 */
function isFingerExtended(
  landmarks: NormalizedLandmark[],
  tipIndex: number,
  pipIndex: number,
  mcpIndex: number
): boolean {
  const wrist = landmarks[WRIST];
  const tip = landmarks[tipIndex];
  const pip = landmarks[pipIndex];
  const mcp = landmarks[mcpIndex];

  const tipToWrist = distance2D(tip, wrist);
  const pipToWrist = distance2D(pip, wrist);
  const mcpToWrist = distance2D(mcp, wrist);

  // Tip must be significantly further from the wrist than PIP and MCP joints
  return tipToWrist > pipToWrist * 1.1 && tipToWrist > mcpToWrist * 1.25;
}

/**
 * Determines thumb extension by comparing tip distance to pinky MCP
 * against IP joint distance to pinky MCP, ensuring orientation independence.
 */
function isThumbExtended(landmarks: NormalizedLandmark[]): boolean {
  const pinkyMcp = landmarks[PINKY_MCP];
  const indexMcp = landmarks[INDEX_MCP];
  const thumbTip = landmarks[THUMB_TIP];
  const thumbIp = landmarks[THUMB_IP];
  const thumbMcp = landmarks[THUMB_MCP];

  const palmWidth = Math.max(distance2D(indexMcp, pinkyMcp), 0.001);
  const tipToPinkyMcp = distance2D(thumbTip, pinkyMcp);
  const ipToPinkyMcp = distance2D(thumbIp, pinkyMcp);
  const tipToIndexMcp = distance2D(thumbTip, indexMcp);

  return (
    tipToPinkyMcp > ipToPinkyMcp * 1.08 &&
    tipToIndexMcp > palmWidth * 0.45 &&
    distance2D(thumbTip, thumbMcp) > palmWidth * 0.35
  );
}

export function classifyHandGesture(landmarks: NormalizedLandmark[]): GestureResult {
  if (!landmarks || landmarks.length < 21) {
    return {
      gesture: 'none',
      confidence: 0,
      fingers: {
        thumb: false,
        index: false,
        middle: false,
        ring: false,
        pinky: false,
      },
      rawIndexTip: null,
    };
  }

  const fingers: FingerStates = {
    thumb: isThumbExtended(landmarks),
    index: isFingerExtended(landmarks, INDEX_TIP, INDEX_PIP, INDEX_MCP),
    middle: isFingerExtended(landmarks, MIDDLE_TIP, MIDDLE_PIP, MIDDLE_MCP),
    ring: isFingerExtended(landmarks, RING_TIP, RING_PIP, RING_MCP),
    pinky: isFingerExtended(landmarks, PINKY_TIP, PINKY_PIP, PINKY_MCP),
  };

  const extendedNonThumb =
    (fingers.index ? 1 : 0) +
    (fingers.middle ? 1 : 0) +
    (fingers.ring ? 1 : 0) +
    (fingers.pinky ? 1 : 0);

  const indexTip = landmarks[INDEX_TIP];
  const rawIndexTip = { x: indexTip.x, y: indexTip.y };

  // Index finger raised, middle/ring/pinky folded -> Draw
  if (fingers.index && !fingers.middle && !fingers.ring && !fingers.pinky) {
    return {
      gesture: 'draw',
      confidence: 0.94,
      fingers,
      rawIndexTip,
    };
  }

  // Index and middle fingers raised, ring/pinky folded -> Selection mode
  if (fingers.index && fingers.middle && !fingers.ring && !fingers.pinky) {
    return {
      gesture: 'select',
      confidence: 0.9,
      fingers,
      rawIndexTip,
    };
  }

  // Closed fist (all non-thumb fingers folded) -> Stop drawing
  if (extendedNonThumb === 0 && !fingers.thumb) {
    return {
      gesture: 'stop',
      confidence: 0.92,
      fingers,
      rawIndexTip,
    };
  }

  if (extendedNonThumb === 0) {
    return {
      gesture: 'stop',
      confidence: 0.78,
      fingers,
      rawIndexTip,
    };
  }

  // Open palm (4 or 5 fingers extended) -> Pause drawing
  if (extendedNonThumb >= 3 && (extendedNonThumb === 4 || fingers.thumb)) {
    return {
      gesture: 'pause',
      confidence: extendedNonThumb === 4 && fingers.thumb ? 0.95 : 0.84,
      fingers,
      rawIndexTip,
    };
  }

  return {
    gesture: 'pause',
    confidence: 0.55,
    fingers,
    rawIndexTip,
  };
}

/**
 * Temporal hysteresis filter preventing rapid flicker between gestures on noisy webcam frames.
 */
export class GestureStabilizer {
  private stableGesture: GestureType = 'none';
  private candidateGesture: GestureType = 'none';
  private candidateCount = 0;
  private framesToSwitch: number;
  private framesToDraw: number;

  constructor(framesToSwitch = 3, framesToDraw = 2) {
    this.framesToSwitch = framesToSwitch;
    this.framesToDraw = framesToDraw;
  }

  public update(nextGesture: GestureType): GestureType {
    if (nextGesture === 'none') {
      // Immediately clear drawing if hand is lost so no stray lines connect
      this.stableGesture = 'none';
      this.candidateGesture = 'none';
      this.candidateCount = 0;
      return 'none';
    }

    if (nextGesture === this.stableGesture) {
      this.candidateGesture = nextGesture;
      this.candidateCount = 0;
      return this.stableGesture;
    }

    if (nextGesture === this.candidateGesture) {
      this.candidateCount += 1;
    } else {
      this.candidateGesture = nextGesture;
      this.candidateCount = 1;
    }

    const threshold = nextGesture === 'draw' ? this.framesToDraw : this.framesToSwitch;
    if (this.candidateCount >= threshold) {
      this.stableGesture = nextGesture;
      this.candidateCount = 0;
    }

    return this.stableGesture;
  }

  public reset(): void {
    this.stableGesture = 'none';
    this.candidateGesture = 'none';
    this.candidateCount = 0;
  }
}
