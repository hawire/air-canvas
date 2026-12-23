import { useCallback, useRef, useState } from 'react';
import type { Stroke } from '../types/airCanvas';

interface HistoryState {
  strokes: Stroke[];
  undone: Stroke[];
}

export function useCanvasHistory() {
  const [history, setHistory] = useState<HistoryState>({
    strokes: [],
    undone: [],
  });

  // Always keep a mutable ref synced for zero-lag canvas redraw reads
  const strokesRef = useRef<Stroke[]>([]);
  strokesRef.current = history.strokes;

  const commitStroke = useCallback((stroke: Stroke) => {
    if (stroke.points.length === 0) {
      return;
    }
    setHistory((prev) => ({
      strokes: [...prev.strokes, stroke],
      undone: [],
    }));
  }, []);

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.strokes.length === 0) {
        return prev;
      }
      const last = prev.strokes[prev.strokes.length - 1];
      return {
        strokes: prev.strokes.slice(0, -1),
        undone: [...prev.undone, last],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => {
      if (prev.undone.length === 0) {
        return prev;
      }
      const next = prev.undone[prev.undone.length - 1];
      return {
        strokes: [...prev.strokes, next],
        undone: prev.undone.slice(0, -1),
      };
    });
  }, []);

  const clear = useCallback(() => {
    setHistory((prev) => {
      if (prev.strokes.length === 0 && prev.undone.length === 0) {
        return prev;
      }
      return {
        strokes: [],
        undone: [],
      };
    });
  }, []);

  return {
    strokes: history.strokes,
    strokesRef,
    canUndo: history.strokes.length > 0,
    canRedo: history.undone.length > 0,
    strokeCount: history.strokes.length,
    commitStroke,
    undo,
    redo,
    clear,
  };
}
