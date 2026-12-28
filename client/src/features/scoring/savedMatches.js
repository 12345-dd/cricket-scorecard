import { openDB } from 'idb';

const STORE = 'matches';
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

// Matches being scored on this device: { matchId, userId, match, log, unsent, savedAt }
let opening = null;
function database() {
  opening ??= openDB('cricket-scorecard', 1, {
    upgrade: (db) => db.createObjectStore(STORE, { keyPath: 'matchId' }),
    terminated: () => {
      opening = null;
    },
  }).catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}

export async function loadSaved(matchId, userId) {
  const record = await (await database()).get(STORE, matchId);
  return record?.userId === userId ? record : null;
}

export const deleteSaved = async (matchId) => (await database()).delete(STORE, matchId);

// Newest first. Old matches with nothing left to send are cleared out.
export async function listSaved(userId) {
  const db = await database();
  const records = await db.getAll(STORE);
  const isOld = ({ unsent, savedAt }) => unsent === 0 && Date.now() - savedAt > KEEP_MS;
  await Promise.all(records.filter(isOld).map(({ matchId }) => db.delete(STORE, matchId)));
  return records.filter((record) => record.userId === userId && !isOld(record)).sort((a, b) => b.savedAt - a.savedAt);
}

// Returns save({ log, unsent }). Writes one at a time, and always finishes with the newest.
export function createSaver({ matchId, userId, match }, onResult) {
  let waiting = null;
  let writing = false;

  async function write() {
    writing = true;
    while (waiting) {
      const record = { matchId, userId, match, ...waiting, savedAt: Date.now() };
      waiting = null;
      try {
        // Strict: on the disk, not only in memory, in case the battery dies.
        const transaction = (await database()).transaction(STORE, 'readwrite', { durability: 'strict' });
        await Promise.all([transaction.store.put(record), transaction.done]);
        onResult(true);
      } catch (error) {
        console.error(error);
        onResult(false);
      }
    }
    writing = false;
  }

  return (change) => {
    waiting = change;
    if (!writing) write();
  };
}

// Waits until no other tab is scoring this match, then keeps it until the signal aborts.
export function holdMatch(matchId, signal) {
  if (!navigator.locks) return Promise.resolve();
  return new Promise((resolve) => {
    navigator.locks
      .request(`scoring:${matchId}`, { signal }, () => {
        if (signal.aborted) return undefined;
        resolve();
        return new Promise((release) => {
          signal.addEventListener('abort', release, { once: true });
        });
      })
      .catch(() => {});
  });
}
