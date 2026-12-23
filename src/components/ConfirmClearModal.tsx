import { useEffect, useRef } from 'react';
import { Trash2, X } from 'lucide-react';

interface ConfirmClearModalProps {
  isOpen: boolean;
  strokeCount: number;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmClearModal({
  isOpen,
  strokeCount,
  onCancel,
  onConfirm,
}: ConfirmClearModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    cancelBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-white/[0.1] bg-[#141820] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400">
            <Trash2 className="h-5 w-5" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2
          id="clear-modal-title"
          className="mt-4 font-display text-lg font-semibold text-slate-50"
        >
          Clear the entire canvas?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          This removes all{' '}
          <span className="font-mono tabular-nums text-slate-200">{strokeCount}</span>{' '}
          {strokeCount === 1 ? 'stroke' : 'strokes'} and resets undo history. Export a PNG
          first if you want to keep a copy.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.08] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-400 cursor-pointer"
          >
            Clear Canvas
          </button>
        </div>
      </div>
    </div>
  );
}
