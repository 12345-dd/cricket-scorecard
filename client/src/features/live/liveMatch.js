import { isTemporary } from '../../lib/api.js';

// Adds an update to the match. Returns null when something in between was missed.
export function addUpdate({ match, log }, { entries, status, lastSeq, result, score }) {
  const have = log.at(-1)?.seq ?? 0;
  const fresh = entries.filter(({ seq }) => seq > have);
  if (fresh.some(({ seq }, index) => seq !== have + index + 1)) return null;
  // Older news, sent again.
  if (fresh.length === 0) return { match, log };
  return { match: { ...match, status, lastSeq, result, score }, log: [...log, ...fresh] };
}

// Follows one match: loads it, then adds each ball as it arrives. Knows nothing about React.
// fetchMatch() returns { match, log }. socket: from socket.io-client, not connected yet.
// onChange({ match, log, error, isConnected }). error: only while there is nothing to show.
export function followMatch({ matchId, fetchMatch, socket, onChange, retryMs = 4000 }) {
  let state = { match: null, log: null, error: null, isConnected: false };
  let loading = false;
  let loadAgain = false;
  let waiting = [];
  let timer = null;
  let closed = false;

  function update(change) {
    state = { ...state, ...change };
    if (!closed) onChange(state);
  }

  function retry(action) {
    clearTimeout(timer);
    if (!closed) timer = setTimeout(action, retryMs);
  }

  async function load() {
    if (loading) {
      loadAgain = true;
      return;
    }
    loading = true;
    loadAgain = false;
    try {
      let next = await fetchMatch();
      for (const news of waiting) {
        next = addUpdate(next, news) ?? next;
        if (next.log.at(-1)?.seq < news.lastSeq) loadAgain = true;
      }
      update({ ...next, error: null });
    } catch (error) {
      if (isTemporary(error)) {
        update({ error: state.match ? null : error });
        retry(load);
      } else {
        update({ match: null, log: null, error });
      }
    }
    waiting = [];
    loading = false;
    if (loadAgain && !closed) load();
  }

  // Watches first and then loads, so no ball falls in between.
  async function watch() {
    try {
      const { ok } = await socket.timeout(5000).emitWithAck('live:watch', { matchId });
      update({ isConnected: ok });
    } catch {
      if (socket.connected) retry(watch);
      return;
    }
    load();
  }

  socket.on('connect', watch);
  socket.on('disconnect', (reason) => {
    update({ isConnected: false });
    // Only this kind of ending is not tried again by itself.
    if (reason === 'io server disconnect') socket.connect();
  });
  // The page still works without live updates.
  socket.on('connect_error', () => {
    if (!state.match && !loading) load();
  });
  socket.on('match:changed', load);
  socket.on('match:entries', (news) => {
    if (loading) waiting.push(news);
    else if (state.match) {
      const next = addUpdate(state, news);
      if (next) update(next);
      else load();
    }
  });
  socket.connect();

  return {
    reload: load,
    close() {
      closed = true;
      clearTimeout(timer);
      socket.disconnect();
    },
  };
}
