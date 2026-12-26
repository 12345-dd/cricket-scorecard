import { Copy } from 'lucide-react';
import { useState } from 'react';
import { Button, buttonClass } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { Toggle } from '../../components/Toggle.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';

export function InvitePanel({ tournament, registration, onChanged }) {
  const [copied, setCopied] = useState('');
  const link = `${window.location.origin}/join/${registration.token}`;
  const message = `Enter your team in ${tournament.name}: ${link}`;
  const base = `/tournaments/${tournament.id}/registration`;

  const setOpen = useAction(async (open) => {
    await request('PUT', base, { open });
    await onChanged();
  });
  const reset = useAction(async () => {
    await request('POST', `${base}/reset`);
    await onChanged();
    setCopied('New link ready. The old one no longer works');
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied('Link copied');
    } catch {
      setCopied('Press and hold the link to copy it');
    }
  }

  return (
    <Card aria-label="Invite captains" className="max-w-2xl">
      <div className="h-12 border-b border-slate-200">
        <Toggle label="Accept new teams" checked={registration.open} onChange={setOpen.run} />
      </div>
      {registration.open && (
        <>
          <p className="mt-4 text-slate-600 max-sm:hidden">Captains open this link to enter their team. You approve each one.</p>
          <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm font-semibold break-all text-ink-950 select-all">{link}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={copy}>
              <Copy size={17} aria-hidden="true" />
              Copy link
            </Button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass('secondary')}
            >
              Send on WhatsApp
            </a>
            <Button
              variant="secondary"
              disabled={reset.busy}
              onClick={() => window.confirm('Make a new link? The old link will stop working.') && reset.run()}
            >
              Make a new link
            </Button>
          </div>
        </>
      )}
      <p role="status" className="mt-3 text-sm font-semibold empty:hidden">
        {(setOpen.error ?? reset.error)?.message ?? copied}
      </p>
    </Card>
  );
}
