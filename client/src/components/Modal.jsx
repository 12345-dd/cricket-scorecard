import { X } from 'lucide-react';
import { useId, useLayoutEffect, useRef } from 'react';

// Render it to open it, and stop rendering it to close it.
export function Modal({ title, onClose, children }) {
  const id = useId();
  const ref = useRef(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    // Closing, rather than only removing it, returns focus to the button that opened it.
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-left text-slate-900 shadow-2xl backdrop:bg-ink-950/60 sm:p-7"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={id} className="font-display text-2xl leading-tight font-black text-ink-950">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-50 text-ink-900 hover:bg-primary-100"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
