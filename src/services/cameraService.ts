import type { CameraErrorInfo } from '../types/airCanvas';

export function isCameraSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export function mapCameraError(error: unknown): CameraErrorInfo {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
        return {
          code: 'denied',
          title: 'Camera permission denied',
          message:
            'Allow camera access in your browser address bar settings, then click Retry Camera.',
        };
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return {
          code: 'not-found',
          title: 'No camera detected',
          message:
            'Connect a webcam or enable your built-in camera, then try starting the camera again.',
        };
      case 'NotReadableError':
      case 'TrackStartError':
        return {
          code: 'in-use',
          title: 'Camera already in use',
          message:
            'Another app or browser tab may be using your webcam. Close it and click Retry Camera.',
        };
      case 'OverconstrainedError':
        return {
          code: 'unknown',
          title: 'Camera configuration unsupported',
          message: 'Your webcam could not match the requested video settings. Please try again.',
        };
      default:
        break;
    }
  }

  return {
    code: 'unknown',
    title: 'Unable to start camera',
    message:
      error instanceof Error && error.message
        ? error.message
        : 'An unexpected error occurred while accessing the webcam.',
  };
}

export async function requestWebcamStream(): Promise<MediaStream> {
  if (!isCameraSupported()) {
    throw new DOMException('Camera API is not supported in this browser.', 'NotSupportedError');
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: 1280, max: 1920 },
        height: { ideal: 720, max: 1080 },
        frameRate: { ideal: 30, max: 60 },
      },
      audio: false,
    });
  } catch (err) {
    // Fallback to basic constraints on older laptops or strict drivers
    if (err instanceof DOMException && err.name === 'OverconstrainedError') {
      return navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
    }
    throw err;
  }
}

export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) {
    return;
  }
  stream.getTracks().forEach((track) => {
    track.stop();
  });
}
