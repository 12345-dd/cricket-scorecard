import { CloudOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { listSaved } from './savedMatches.js';

const RECENT_MS = 24 * 60 * 60 * 1000;

// Leads back to a match with balls still to send, or to one that can be scored without a connection.
export function UnsentNotice() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let current = true;
    async function look() {
      const saved = await listSaved(user.id).catch(() => []);
      const unsent = saved.find((record) => record.unsent > 0);
      const recent = navigator.onLine ? null : saved.find((record) => Date.now() - record.savedAt < RECENT_MS);
      if (current) setNotice(unsent ? { ...unsent, isUnsent: true } : (recent ?? null));
    }
    look();
    window.addEventListener('online', look);
    window.addEventListener('offline', look);
    return () => {
      current = false;
      window.removeEventListener('online', look);
      window.removeEventListener('offline', look);
    };
  }, [user.id, pathname]);

  if (!notice) return null;
  const { match, isUnsent } = notice;
  const name = `${match.home.shortName} v ${match.away.shortName}`;
  return (
    <div role="status" className="flex shrink-0 items-center gap-2.5 bg-highlight-300 px-4 py-1 text-sm font-semibold text-ink-950 sm:px-6">
      <CloudOff size={18} className="shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 truncate">{isUnsent ? `${name}: not all sent` : `Offline. ${name} still works`}</p>
      <Link to={`/tournaments/${match.tournament.id}/matches/${match.id}/score`} className="grid min-h-10 shrink-0 place-items-center rounded-control bg-ink-950 px-4 font-bold text-white">
        {isUnsent ? 'Send now' : 'Open'}
      </Link>
    </div>
  );
}
