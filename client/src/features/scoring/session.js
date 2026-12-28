import {
  EVENT, extendMatch, MAX_ENTRIES_AT_ONCE, resolveLog, REVISION, ScoringError, undoLastAction,
} from '@cricket/shared';

const LONGEST_WAIT_MS = 15_000;
const CHANGED_ELSEWHERE = 'Someone else is scoring this match too. This is the latest score, so check your last ball.';
// No connection, or the server is having trouble. Anything else is a refusal, and trying again won't help.
const isTemporary = ({ status }) => status === 0 || status === 429 || status >= 500;

const inningsLog = (log, innings) => log.filter((entry) => entry.innings === innings);
// The innings with the latest action in it, or undefined.
const lastPlayed = (log) => [2, 1].find((number) => resolveLog(inningsLog(log, number)).length > 0);

// Keeps the match log on this device. Each action shows at once and is sent to the server
// in order, in the background. Knows nothing about React.
// setup: { rules, toss, sides }. fetchLog() returns { log }. send(entries) saves them.
export function createScoringSession({ setup, fetchLog, send, firstWaitMs = 1000 }) {
  let state = { log: null, unsaved: 0, offline: false, error: null, loadError: null };
  let queue = [];
  let sending = false;
  let failures = 0;
  let timer = null;
  let closed = false;
  const listeners = new Set();

  function update(change) {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  }

  async function load() {
    try {
      const { log } = await fetchLog();
      update({ log, loadError: null });
    } catch (loadError) {
      update({ loadError });
    }
  }

  async function flush() {
    clearTimeout(timer);
    if (sending || closed || queue.length === 0) return;
    sending = true;
    const batch = queue.slice(0, MAX_ENTRIES_AT_ONCE);
    try {
      await send(batch);
      queue = queue.slice(batch.length);
      failures = 0;
      update({ unsaved: queue.length, offline: false });
    } catch (error) {
      if (isTemporary(error)) {
        const wait = Math.min(LONGEST_WAIT_MS, firstWaitMs * 2 ** failures);
        failures += 1;
        update({ offline: true });
        if (!closed) timer = setTimeout(flush, wait);
        return;
      }
      // The server has a different log, so start again from what it has.
      queue = [];
      update({ log: null, unsaved: 0, offline: false, error: error.code === 'LOG_CHANGED' ? CHANGED_ELSEWHERE : error.message });
      await load();
    } finally {
      sending = false;
    }
    flush();
  }

  // Returns false, with the reason in state.error, when the rules do not allow it.
  function add(innings, ...events) {
    if (!state.log) return false;
    const lastSeq = state.log.at(-1)?.seq ?? 0;
    const entries = events.map((event, index) => ({ id: crypto.randomUUID(), seq: lastSeq + index + 1, innings, event }));
    try {
      extendMatch(setup, state.log, entries);
    } catch (error) {
      if (!(error instanceof ScoringError)) throw error;
      update({ error: error.message });
      return false;
    }
    queue = [...queue, ...entries];
    update({ log: [...state.log, ...entries], unsaved: queue.length, error: null });
    flush();
    return true;
  }

  function undo() {
    const innings = lastPlayed(state.log ?? []);
    return Boolean(innings) && add(innings, undoLastAction(inningsLog(state.log, innings)));
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      closed = false;
      if (!state.log) load();
      flush();
    },
    stop() {
      closed = true;
      clearTimeout(timer);
    },
    load,
    flush,
    add,
    undo,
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
