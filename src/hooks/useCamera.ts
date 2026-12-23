import { useCallback, useEffect, useRef, useState } from 'react';
import type { CameraErrorInfo, CameraStatus } from '../types/airCanvas';
import {
  isCameraSupported,
  mapCameraError,
  requestWebcamStream,
  stopMediaStream,
} from '../services/cameraService';

interface UseCameraResult {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  error: CameraErrorInfo | null;
  isActive: boolean;
  startCamera: () => Promise<boolean>;
  stopCamera: () => void;
}

export function useCamera(): UseCameraResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestIdRef = useRef(0);

  const [status, setStatus] = useState<CameraStatus>(() =>
    isCameraSupported() ? 'idle' : 'unsupported'
  );
  const [error, setError] = useState<CameraErrorInfo | null>(() =>
    isCameraSupported()
      ? null
      : {
          code: 'unsupported',
          title: 'Browser camera unavailable',
          message:
            'Your browser does not support webcam access via MediaDevices. Use a recent version of Chrome, Edge, Firefox, or Safari over HTTPS.',
        }
  );

  const stopCamera = useCallback(() => {
    requestIdRef.current += 1;
    stopMediaStream(streamRef.current);
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }

    setStatus((prev) => (prev === 'unsupported' ? 'unsupported' : 'idle'));
    setError((prev) => (prev?.code === 'unsupported' ? prev : null));
  }, []);

  const startCamera = useCallback(async (): Promise<boolean> => {
    if (!isCameraSupported()) {
      setStatus('unsupported');
      setError({
        code: 'unsupported',
        title: 'Browser camera unavailable',
        message:
          'Your browser does not support webcam access. Try opening Air Canvas in Chrome, Edge, Firefox, or Safari.',
      });
      return false;
    }

    // Cancel any previous pending request
    const currentRequestId = ++requestIdRef.current;
    stopMediaStream(streamRef.current);
    streamRef.current = null;

    setStatus('requesting');
    setError(null);

    try {
      const stream = await requestWebcamStream();

      // If stopped or superseded while awaiting permission dialog, release tracks immediately
      if (currentRequestId !== requestIdRef.current) {
        stopMediaStream(stream);
        return false;
      }

      streamRef.current = stream;

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        await video.play();
      }

      if (currentRequestId !== requestIdRef.current) {
        stopMediaStream(stream);
        streamRef.current = null;
        return false;
      }

      setStatus('active');
      return true;
    } catch (err) {
      if (currentRequestId !== requestIdRef.current) {
        return false;
      }
      const mapped = mapCameraError(err);
      setError(mapped);
      setStatus(mapped.code === 'denied' ? 'denied' : 'error');
      return false;
    }
  }, []);

  // Guarantee webcam tracks are released when component unmounts
  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  return {
    videoRef,
    status,
    error,
    isActive: status === 'active',
    startCamera,
    stopCamera,
  };
}
