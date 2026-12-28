import { useCallback, useEffect, useState } from 'react';
import { ApiError, isTemporary, request } from '../../lib/api.js';
import { deleteSaved, holdMatch, loadSaved } from './savedMatches.js';

const SLOW_MS = 4000;
const OTHER_TAB_MS = 800;

const orTooSlow = (promise) =>
  Promise.race([
    promise,
    new Promise((resolve, reject) => {
      setTimeout(() => reject(new ApiError({ message: 'The connection is too slow' })), SLOW_MS);
    }),
  ]);

// Unsent balls belong to the match as it was when they were scored, so that copy is used.
// Without a connection, so is the copy from last time.
async function openMatch(path, matchId, userId) {
  const saved = await loadSaved(matchId, userId).catch(() => null);
  if (saved?.unsent > 0) return { match: saved.match, saved };
  try {
    const { match } = await (saved ? orTooSlow(request('GET', path)) : request('GET', path));
    return { match, saved };
  } catch (error) {
    if (saved && isTemporary(error)) return { match: saved.match, saved };
    throw error;
  }
}

// state: { match, saved, error, otherTab }. startAgain({ forget }) reloads, after deleting this device's copy if asked.
export function useScoringMatch(path, matchId, userId) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const hold = new AbortController();
    const show = (next) => !hold.signal.aborted && setState({ ...next, attempt });
    const waiting = setTimeout(() => show({ otherTab: true }), OTHER_TAB_MS);
    (async () => {
      await holdMatch(matchId, hold.signal);
      clearTimeout(waiting);
      show({});
      try {
        show(await openMatch(path, matchId, userId));
      } catch (error) {
        show({ error });
      }
    })();
    return () => {
      clearTimeout(waiting);
      hold.abort();
    };
  }, [path, matchId, userId, attempt]);

  const startAgain = useCallback(
    async ({ forget = false } = {}) => {
      if (forget) await deleteSaved(matchId);
      setAttempt((current) => current + 1);
    },
    [matchId],
  );
  // While starting again, nothing from before is shown.
  return { ...(state.attempt === attempt ? state : {}), attempt, startAgain };
}
