import {
  EVENT, extendMatch, computeMatch, MAX_ENTRIES_AT_ONCE, resolveLog, REVISION, ScoringError, takeOver, undoLastAction,
} from '@cricket/shared';
import { isTemporary } from '../../lib/api.js';

const LONGEST_WAIT_MS = 15_000;

const inningsLog = (log, innings) => log.filter((entry) => entry.innings === innings);
// The innings with the latest action in it, or undefined.
const lastPlayed = (log) =>
  [...new Set(log.map(({ innings }) => innings))].sort((a, b) => b - a).find((number) => resolveLog(inningsLog(log, number)).length > 0);

const numbered = (log, events) => {
  const lastSeq = log.at(-1)?.seq ?? 0;
  return events.map(({ innings, event }, index) => ({ id: crypto.randomUUID(), seq: lastSeq + index + 1, innings, event }));
};

// Keeps the match log on this device. Each action shows and is saved here at once, and is sent
// to the server in order, in the background. Knows nothing about React.
// setup: { rules, toss, sides }. fetchLog() returns { log }. send(entries) saves them on the server.
// saved: { log, unsent } from last time, or null. save({ log, unsent }) keeps it on this device.
// The unsent entries are always the last ones in the log.
export function createScoringSession({ setup, fetchLog, send, saved = null, save = () => {}, firstWaitMs = 1000 }) {
  // problem: the server refused the unsent entries. { code, message, theirs }, where theirs is its own log.
  let state = { log: null, unsaved: 0, offline: false, error: null, loadError: null, problem: null };
  let queue = [];
  let sending = false;
  let failures = 0;
  let timer = null;
  let closed = false;
  const listeners = new Set();

  function update(change) {
    state = { ...state, ...change };
    // After closing, another tab may be the one keeping this match.
    if (!closed && state.log && ('log' in change || 'unsaved' in change)) save({ log: state.log, unsent: queue.length });
    listeners.forEach((listener) => listener());
  }

  // Shows the server's log, unless something was scored here in the meantime.
  async function load() {
    const before = state.log;
    try {
      const { log } = await fetchLog();
      if (state.log === before && queue.length === 0) update({ log, loadError: null, offline: false });
    } catch (loadError) {
      update(state.log ? { offline: isTemporary(loadError) } : { loadError });
    }
  }

  function retryLater() {
    const wait = Math.min(LONGEST_WAIT_MS, firstWaitMs * 2 ** failures);
    failures += 1;
    update({ offline: true });
    if (!closed) timer = setTimeout(flush, wait);
  }

  async function flush() {
    clearTimeout(timer);
    if (sending || closed || queue.length === 0 || state.problem) return;
    sending = true;
    const batch = queue.slice(0, MAX_ENTRIES_AT_ONCE);
    try {
      await send(batch);
      queue = queue.slice(batch.length);
      failures = 0;
      update({ unsaved: queue.length, offline: false });
    } catch (error) {
      if (isTemporary(error)) return retryLater();
      // Never thrown away here: the scorer decides.
      let theirs = null;
      if (error.code === 'LOG_CHANGED') {
        try {
          ({ log: theirs } = await fetchLog());
        } catch {
          return retryLater();
        }
      }
      update({ offline: false, problem: { code: error.code, message: error.message, theirs } });
      return undefined;
    } finally {
      sending = false;
    }
    return flush();
  }

  function append(log, entries) {
    try {
      extendMatch(setup, log, entries);
    } catch (error) {
      if (!(error instanceof ScoringError)) throw error;
      update({ error: error.message });
      return false;
    }
    queue = [...queue, ...entries];
    update({ log: [...log, ...entries], unsaved: queue.length, error: null, problem: null });
    flush();
    return true;
  }

  // Returns false, with the reason in state.error, when the rules do not allow it.
  function add(innings, ...events) {
    if (!state.log || state.problem) return false;
    return append(state.log, numbered(state.log, events.map((event) => ({ innings, event }))));
  }

  function undo() {
    const innings = lastPlayed(state.log ?? []);
    return Boolean(innings) && add(innings, undoLastAction(inningsLog(state.log, innings)));
  }

  // After both devices scored: makes this device's match the real one.
  function keepMine() {
    const { theirs } = state.problem;
    const dropped = queue;
    queue = [];
    const kept = append(theirs, numbered(theirs, takeOver(theirs, state.log)));
    if (!kept) queue = dropped;
    return kept;
  }

  function start() {
    closed = false;
    if (!state.log && saved) {
      try {
        computeMatch(setup, saved.log);
        queue = saved.unsent > 0 ? saved.log.slice(-saved.unsent) : [];
        update({ log: saved.log, unsaved: queue.length });
      } catch (error) {
        // Kept from before the toss was changed. Only possible when nothing was waiting to be sent.
        if (!(error instanceof ScoringError)) throw error;
      }
    }
    if (queue.length > 0) flush();
    else load();
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start,
    stop() {
      closed = true;
      clearTimeout(timer);
    },
    load,
    flush,
    add,
    undo,
    keepMine,
    retry() {
      update({ problem: null });
      flush();
    },
    fail: (error) => update({ error }),
    canUndo: () => Boolean(lastPlayed(state.log ?? [])),
    logOf: (innings) => inningsLog(state.log ?? [], innings),
  };
}

// Swaps one ball for another. If it is no longer a wicket, the batter who came in next goes too.
export function replaceBall(entries, ballId, ball) {
  const active = resolveLog(entries);
  const index = active.findIndex(({ id }) => id === ballId);
  const next = active[index + 1];
  const cameIn = active[index].wicket && next?.type === EVENT.BATTER_IN;
  return { type: REVISION.EVENTS_REPLACED, targetIds: cameIn ? [ballId, next.id] : [ballId], replacements: [ball] };
}
