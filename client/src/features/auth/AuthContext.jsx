import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import * as api from '../../lib/api.js';

const AuthContext = createContext(null);

export const useAuth = () => use(AuthContext);

export function AuthProvider({ children }) {
  // status: 'loading' | 'ready' | 'unreachable'
  const [state, setState] = useState({ status: 'loading', user: null });

  const resume = useCallback(async () => {
    setState({ status: 'loading', user: null });
    try {
      setState({ status: 'ready', user: await api.resumeSession() });
    } catch {
      // The session may still be valid, so do not treat this as signed out.
      setState({ status: 'unreachable', user: null });
    }
  }, []);

  useEffect(() => {
    api.setSignedOutHandler(() => setState({ status: 'ready', user: null }));
    resume();
  }, [resume]);

  const logInWithGoogle = useCallback(async (credential) => {
    setState({ status: 'ready', user: await api.logInWithGoogle(credential) });
  }, []);

  const value = useMemo(() => {
    const setUser = (user) => setState({ status: 'ready', user });
    return {
      ...state,
      resume,
      signUp: async (details) => setUser(await api.signUp(details)),
      logIn: async (details) => setUser(await api.logIn(details)),
      logInWithGoogle,
      logOut: async (options) => {
        await api.logOut(options);
        setState({ status: 'ready', user: null, choseToLeave: true });
      },
    };
  }, [state, resume, logInWithGoogle]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
