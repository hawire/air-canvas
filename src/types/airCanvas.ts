export type DrawingTool = 'brush' | 'eraser';

export type CanvasBackground = 'dark' | 'light' | 'transparent';

export type GestureType = 'none' | 'draw' | 'select' | 'stop' | 'pause';

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'error'
  | 'unsupported';

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error';

export type TrackingState = 'inactive' | 'loading' | 'searching' | 'tracking' | 'error';

export interface Point {
  x: number;
  y: number;
}

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface Stroke {
  id: string;
  tool: DrawingTool;
  color: string;
  size: number;
  points: Point[];
}

export interface ColorSwatch {
  id: string;
  name: string;
  hex: string;
}

export interface GestureInfo {
  id: Exclude<GestureType, 'none'>;
  label: string;
  shortLabel: string;
  instruction: string;
}

export interface FingerStates {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
}

export interface GestureResult {
  gesture: GestureType;
  confidence: number;
  fingers: FingerStates;
  rawIndexTip: Point | null;
}

export interface TrackingSnapshot {
  trackingState: TrackingState;
  gesture: GestureType;
  handDetected: boolean;
  handedness: string | null;
  fps: number;
  confidence: number;
}

export interface AirCursorState {
  visible: boolean;
  x: number;
  y: number;
  gesture: GestureType;
  isDrawing: boolean;
  dwellTargetLabel: string | null;
}

export interface CameraErrorInfo {
  code: 'denied' | 'not-found' | 'in-use' | 'unsupported' | 'unknown';
  title: string;
  message: string;
}
