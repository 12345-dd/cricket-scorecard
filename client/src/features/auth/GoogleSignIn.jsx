import { useEffect, useRef, useState } from 'react';
import { FormError } from '../../components/PageState.jsx';
import { fetchAuthConfig } from '../../lib/api.js';
import { useAuth } from './AuthContext.jsx';

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const MAX_WIDTH = 400;

let loading = null;
let onCredential = () => {};

// Google's script is loaded, and set up, once.
function loadGoogle(clientId) {
  loading ??= new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: SCRIPT_URL, async: true });
    script.onload = () => {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: ({ credential }) => onCredential(credential),
      });
      resolve(window.google.accounts.id);
    };
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error('Google sign-in could not load'));
    };
    document.head.append(script);
  });
  return loading;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
      <path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
      <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
      <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
      <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
    </svg>
  );
}

function Divider() {
  return (
    <div className="my-2.5 flex items-center gap-4 text-sm sm:my-5 lg:my-3.5 text-slate-600">
      <span className="h-px flex-1 bg-slate-200" />
      or use your email
      <span className="h-px flex-1 bg-slate-200" />
    </div>
  );
}

// What to do about a button that cannot work yet. Shown to developers only.
function explain(failure) {
  if (failure.status === 404) return 'The API is running old code. Stop it with Ctrl+C, then run npm run dev.';
  return failure.message;
}

export function GoogleSignIn() {
  const { logInWithGoogle } = useAuth();
  const slot = useRef(null);
  const [ready, setReady] = useState(false);
  // Why Google's own button cannot be shown.
  const [problem, setProblem] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    onCredential = (credential) => {
      setError('');
      logInWithGoogle(credential).catch((failure) => active && setError(failure.message));
    };

    (async () => {
      try {
        const { googleClientId } = await fetchAuthConfig();
        if (!googleClientId) throw new Error('Google sign-in needs a client ID. Follow “Google sign-in” in the README.');
        const google = await loadGoogle(googleClientId);
        if (!active) return;
        google.renderButton(slot.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'center',
          width: Math.min(MAX_WIDTH, slot.current.offsetWidth),
        });
        setReady(true);
      } catch (failure) {
        if (active) setProblem(explain(failure));
      }
    })();

    return () => {
      active = false;
    };
  }, [logInWithGoogle]);

  // Email login still works without Google, so visitors do not need to hear about it.
  if (problem && !import.meta.env.DEV) return null;

  return (
    <div aria-busy={!ready && !problem}>
      <div ref={slot} className={`flex min-h-11 justify-center ${problem ? 'hidden' : ''}`} />
      {/* Development only: stands in for Google's button, and says what is missing. */}
      {problem && (
        <button
          type="button"
          onClick={() => setError(problem)}
          className="flex min-h-11 w-full items-center justify-center gap-3 rounded-full border border-slate-300 bg-white font-semibold text-slate-800 hover:bg-slate-50"
        >
          <GoogleMark />
          Continue with Google
        </button>
      )}
      {error && (
        <div className="mt-3">
          <FormError>{error}</FormError>
        </div>
      )}
      <Divider />
    </div>
  );
}
