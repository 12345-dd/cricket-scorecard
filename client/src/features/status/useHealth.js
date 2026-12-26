import { useEffect, useState } from 'react';
import { fetchHealth } from '../../lib/api.js';

const POLL_MS = 5000;

export function useHealth() {
  const [state, setState] = useState({ phase: 'checking', health: null });

  useEffect(() => {
    const controller = new AbortController();
    let timer;

    async function check() {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(POLL_MS)]);
        const health = await fetchHealth({ signal });
        if (!controller.signal.aborted) setState({ phase: 'reachable', health });
      } catch {
        if (!controller.signal.aborted) setState({ phase: 'unreachable', health: null });
      }
      if (!controller.signal.aborted) timer = setTimeout(check, POLL_MS);
    }

    check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  return state;
}
