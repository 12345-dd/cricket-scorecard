import { Button } from './Button.jsx';

export function Loading() {
  return (
    <p role="status" className="py-16 text-chalk">
      Loading…
    </p>
  );
}

export function LoadError({ error, onRetry }) {
  return (
    <div role="alert" className="mt-8 rounded-md bg-board-deep p-5">
      <p className="font-semibold">{error.message}</p>
      {onRetry && (
        <Button variant="paint" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}
