import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import * as api from '../../lib/api.js';
import { toast } from '../../lib/toast.jsx';

const AuthContext = createContext(null);

export const useAuth = () => use(AuthContext);

// Who was signed in here last, so matches can be scored without a connection.
// It gives no access to the server: that still needs the session.
const REMEMBERED_KEY = 'signed-in-user';
const SLOW_MS = 4000;

function remembered() {
  try {
    return JSON.parse(localStorage.getItem(REMEMBERED_KEY));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  // status: 'loading' | 'ready' | 'unreachable'
  const [state, setState] = useState({ status: 'loading', user: null });

  const resume = useCallback(async () => {
    setState({ status: 'loading', user: null });
    const lastUser = remembered();
    const goAhead = () => setState((now) => (now.status === 'loading' ? { status: 'ready', user: lastUser } : now));
    const slow = lastUser && setTimeout(goAhead, SLOW_MS);
    try {
      setState({ status: 'ready', user: await api.resumeSession() });
    } catch {
      // The session may still be valid, so do not treat this as signed out.
      if (lastUser) goAhead();
      else setState({ status: 'unreachable', user: null });
    } finally {
      clearTimeout(slow);
    }
  }, []);

  useEffect(() => {
    api.setSignedOutHandler(() => setState({ status: 'ready', user: null }));
    resume();
  }, [resume]);

  const { status, user } = state;
  useEffect(() => {
    if (status !== 'ready') return;
    if (user) localStorage.setItem(REMEMBERED_KEY, JSON.stringify(user));
    else localStorage.removeItem(REMEMBERED_KEY);
  }, [status, user]);

  const logInWithGoogle = useCallback(async (credential) => {
    const signedIn = await api.logInWithGoogle(credential);
    setState({ status: 'ready', user: signedIn });
    if (signedIn?.name) toast.success(`Welcome back, ${signedIn.name}!`);
  }, []);

  const value = useMemo(() => {
    const setUser = (signedIn, greeting = 'Welcome back') => {
      setState({ status: 'ready', user: signedIn });
      if (signedIn?.name) toast.success(`${greeting}, ${signedIn.name}!`);
    };
    return {
      ...state,
      resume,
      signUp: async (details) => setUser(await api.signUp(details), 'Welcome'),
      logIn: async (details) => setUser(await api.logIn(details)),
      resetPassword: async (details) => setUser(await api.resetPassword(details)),
      logInWithGoogle,
      logOut: async (options) => {
        await api.logOut(options);
        setState({ status: 'ready', user: null, choseToLeave: true });
        toast.info('You have been logged out.');
      },
    };
  }, [state, resume, logInWithGoogle]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
