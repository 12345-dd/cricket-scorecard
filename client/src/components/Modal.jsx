import { X } from 'lucide-react';
import { useId, useLayoutEffect, useRef } from 'react';

const SIZES = { large: 'max-w-200', wide: 'max-w-5xl' };

// Render it to open it, and stop rendering it to close it.
// size: 'large' or 'wide', whose content shrinks to fit the screen.
export function Modal({ title, size, onClose, children }) {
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
      className={`m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] overflow-y-auto rounded-2xl bg-white text-left text-zinc-900 shadow-2xl backdrop:bg-ink-950/60 ${size ? `flex flex-col p-4 sm:p-6 ${SIZES[size]}` : 'max-w-lg p-5 sm:p-7'}`}
    >
      <div className={`flex shrink-0 items-center justify-between gap-3 ${size ? 'mb-2 sm:mb-3' : 'mb-4'}`}>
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
