import { CircleAlert } from 'lucide-react';
import { Button } from './Button.jsx';

export function Loading() {
  return (
    <div role="status" className="flex-1 space-y-4">
      <span className="sr-only">Loading…</span>
      <div className="h-14 rounded-2xl bg-primary-100 motion-safe:animate-pulse" />
      <div className="h-14 rounded-2xl bg-primary-50 motion-safe:animate-pulse" />
      <div className="h-14 rounded-2xl bg-primary-50 motion-safe:animate-pulse" />
    </div>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
      <CircleAlert size={18} className="mt-px shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

export function LoadError({ error, onRetry }) {
  return (
    <div className="space-y-3">
      <FormError>{error.message}</FormError>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
