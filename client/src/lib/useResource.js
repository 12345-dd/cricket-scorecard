import { useCallback, useEffect, useState } from 'react';
import { request } from './api.js';

// Loads data from the API. Reloading keeps the current data on screen until the new data arrives.
// Without a path, nothing is loaded.
export function useResource(path) {
  const [state, setState] = useState({ path, data: null, error: null });

  const reload = useCallback(async () => {
    if (!path) return;
    try {
      setState({ path, data: await request('GET', path), error: null });
    } catch (error) {
      setState((current) => ({ path, data: current.path === path ? current.data : null, error }));
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data: state.path === path ? state.data : null, error: state.error, reload };
}
