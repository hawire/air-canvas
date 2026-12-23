import { useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import type {
  GestureType,
  ModelStatus,
  NormalizedLandmark,
  Point,
  TrackingSnapshot,
} from '../types/airCanvas';
import {
  detectHandFrame,
  disposeHandLandmarker,
  getHandLandmarker,
} from '../services/handTrackingService';
import { classifyHandGesture, GestureStabilizer } from '../services/gestureRecognizer';

export interface HandFramePayload {
  landmarks: NormalizedLandmark[] | null;
  rawIndexTip: Point | null;
  gesture: GestureType;
  confidence: number;
  handedness: string | null;
}

interface UseHandTrackingOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  onFrame: (payload: HandFramePayload) => void;
}

const INITIAL_SNAPSHOT: TrackingSnapshot = {
  trackingState: 'inactive',
  gesture: 'none',
  handDetected: false,
  handedness: null,
  fps: 0,
  confidence: 0,
};

export function useHandTracking({ videoRef, enabled, onFrame }: UseHandTrackingOptions) {
  const [modelStatus, setModelStatus] = useState<ModelStatus>('idle');
  const [modelError, setModelError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<TrackingSnapshot>(INITIAL_SNAPSHOT);

  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const stabilizerRef = useRef(new GestureStabilizer(3, 2));

  useEffect(() => {
    if (!enabled) {
      stabilizerRef.current.reset();
      setSnapshot(INITIAL_SNAPSHOT);
      onFrameRef.current({
        landmarks: null,
        rawIndexTip: null,
        gesture: 'none',
        confidence: 0,
        handedness: null,
      });
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let lastVideoTime = -1;
    let lastTimestamp = 0;
    let frameCounter = 0;
    let lastFpsCheck = performance.now();
    let currentFps = 0;

    let lastPublishedGesture: GestureType = 'none';
    let lastPublishedDetected = false;
    let lastPublishedState: TrackingSnapshot['trackingState'] = 'loading';
    let lastPublishedTime = 0;

    const runLoop = (landmarker: HandLandmarker) => {
      const tick = () => {
        if (cancelled) return;

        const video = videoRef.current;
        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          const videoTime = video.currentTime;
          if (videoTime !== lastVideoTime) {
            lastVideoTime = videoTime;

            const now = performance.now();
            const timestampMs = now <= lastTimestamp ? lastTimestamp + 1 : now;
            lastTimestamp = timestampMs;

            try {
              const result = detectHandFrame(landmarker, video, timestampMs);
              const rawLandmarks = result?.landmarks?.[0] ?? null;
              const handednessLabel = result?.handednesses?.[0]?.[0]?.categoryName ?? null;

              let gesture: GestureType = 'none';
              let confidence = 0;
              let rawIndexTip: Point | null = null;

              if (rawLandmarks) {
                const classification = classifyHandGesture(rawLandmarks);
                gesture = stabilizerRef.current.update(classification.gesture);
                confidence = classification.confidence;
                rawIndexTip = classification.rawIndexTip;
              } else {
                gesture = stabilizerRef.current.update('none');
              }

              onFrameRef.current({
                landmarks: rawLandmarks,
                rawIndexTip,
                gesture,
                confidence,
                handedness: handednessLabel,
              });

              frameCounter += 1;
              const elapsed = now - lastFpsCheck;
              if (elapsed >= 600) {
                currentFps = Math.round((frameCounter * 1000) / elapsed);
                frameCounter = 0;
                lastFpsCheck = now;
              }

              const nextDetected = rawLandmarks !== null;
              const nextState: TrackingSnapshot['trackingState'] = nextDetected
                ? 'tracking'
                : 'searching';

              const stateChanged =
                gesture !== lastPublishedGesture ||
                nextDetected !== lastPublishedDetected ||
                nextState !== lastPublishedState;

              // Only update React UI state when status changes or once every ~500ms for FPS readout
              if (stateChanged || now - lastPublishedTime >= 500) {
                lastPublishedGesture = gesture;
                lastPublishedDetected = nextDetected;
                lastPublishedState = nextState;
                lastPublishedTime = now;

                setSnapshot({
                  trackingState: nextState,
                  gesture,
                  handDetected: nextDetected,
                  handedness: handednessLabel,
                  fps: currentFps,
                  confidence,
                });
              }
            } catch (err) {
              console.warn('Hand tracking frame error:', err);
            }
          }
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    };

    setModelStatus('loading');
    setModelError(null);
    setSnapshot({
      ...INITIAL_SNAPSHOT,
      trackingState: 'loading',
    });

    getHandLandmarker()
      .then((instance) => {
        if (cancelled) return;
        landmarkerRef.current = instance;
        setModelStatus('ready');
        setSnapshot({
          ...INITIAL_SNAPSHOT,
          trackingState: 'searching',
        });
        runLoop(instance);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Failed to load MediaPipe HandLandmarker:', err);
        setModelStatus('error');
        setModelError(
          'Could not initialize the local hand-tracking model. Check your internet connection for the initial model download and retry.'
        );
        setSnapshot({
          ...INITIAL_SNAPSHOT,
          trackingState: 'error',
        });
      });

    return () => {
      cancelled = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      stabilizerRef.current.reset();
    };
  }, [enabled, videoRef]);

  // Clean up MediaPipe instance when the app unmounts
  useEffect(() => {
    return () => {
      disposeHandLandmarker();
      landmarkerRef.current = null;
    };
  }, []);

  return {
    modelStatus,
    modelError,
    snapshot,
  };
}
