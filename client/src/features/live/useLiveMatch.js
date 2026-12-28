import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { request } from '../../lib/api.js';
import { followMatch } from './liveMatch.js';

const EMPTY = { match: null, log: null, error: null, isConnected: false };

// A match that keeps itself up to date: { match, log, error, isConnected, reload }.
// path: where it is loaded from.
export function useLiveMatch(matchId, path = `/live/${encodeURIComponent(matchId)}`) {
  const [state, setState] = useState(EMPTY);
  const follower = useRef(null);

  useEffect(() => {
    setState(EMPTY);
    follower.current = followMatch({
      matchId,
      fetchMatch: () => request('GET', path),
      socket: io({ autoConnect: false, timeout: 5000, transports: ['websocket', 'polling'], tryAllTransports: true }),
      onChange: setState,
    });
    return () => follower.current.close();
  }, [matchId, path]);

  return { ...state, reload: useCallback(() => follower.current?.reload(), []) };
}
