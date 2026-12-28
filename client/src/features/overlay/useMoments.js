import { useEffect, useRef, useState } from 'react';
import { momentsBetween, winBetween } from './moments.js';

// Matches the length of the animations in overlay.css.
export const MOMENT_MS = 4000;

// The moment to show now, or null. They follow one another.
export function useMoments(match, parts) {
  const [queue, setQueue] = useState([]);
  const last = useRef(null);

  useEffect(() => {
    if (!match) return;
    const before = last.current;
    last.current = { parts, result: match.result };
    // What happened before the page was opened is not shown.
    if (!before) return;
    const fresh = momentsBetween(before.parts, parts, match.rules);
    if (fresh === null) setQueue([]);
    else {
      const added = [...fresh, ...winBetween(before.result, match)];
      if (added.length > 0) setQueue((waiting) => [...waiting, ...added]);
    }
  }, [match, parts]);

  const current = queue[0] ?? null;
  useEffect(() => {
    if (!current) return undefined;
    const timer = setTimeout(() => setQueue((waiting) => waiting.slice(1)), MOMENT_MS);
    return () => clearTimeout(timer);
  }, [current]);

  return current;
}
