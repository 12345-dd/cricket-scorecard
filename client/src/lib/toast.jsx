import { AlertTriangle, LogOut } from 'lucide-react';
import { createRoot } from 'react-dom/client';
import { toast } from 'react-toastify';

export { toast };

/**
 * Show a centered confirmation modal with a blurred backdrop instead of window.confirm.
 * Resolves to true if confirmed, false if cancelled or dismissed.
 */
export function confirmToast(
  message,
  { title = 'Confirm Action', confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = true } = {},
) {
  return new Promise((resolve) => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      root.unmount();
      container.remove();
      resolve(value);
    };

    const isLogout = /log\s*out/i.test(confirmLabel) || /log\s*out/i.test(message);
    const Icon = isLogout ? LogOut : AlertTriangle;
    const heading = isLogout ? 'Confirm Logout' : title;

    root.render(
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-xs"
        onClick={(e) => {
          if (e.target === e.currentTarget) finish(false);
        }}
      >
        <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-ink-950/5">
          <div className="flex items-start gap-3.5">
            <div
              className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                danger || isLogout ? 'bg-rose-50 text-rose-600' : 'bg-primary-50 text-primary-700'
              }`}
            >
              <Icon size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 id="confirm-modal-title" className="text-base font-bold text-ink-950">
                {heading}
              </h3>
              <p className="mt-1 text-sm leading-snug text-zinc-600">{message}</p>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => finish(false)}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => finish(true)}
              className={`rounded-xl px-4 py-2 text-sm font-bold text-white transition-colors ${
                danger || isLogout ? 'bg-rose-600 hover:bg-rose-700' : 'bg-primary-700 hover:bg-primary-800'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>,
    );
  });
}
