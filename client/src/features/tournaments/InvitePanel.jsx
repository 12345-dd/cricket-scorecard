import { useState } from 'react';
import { Button, buttonClass } from '../../components/Button.jsx';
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
    <section aria-labelledby="invite" className="on-plate rounded-md bg-plate p-5 text-ink sm:p-6">
      <h2 id="invite" className="font-display text-2xl font-black">
        Invite captains
      </h2>
      <Toggle label="Accept new teams" checked={registration.open} onChange={setOpen.run} />
      {registration.open && (
        <>
          <p className="mt-4 rounded-md bg-white p-3 text-sm break-all select-all">{link}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={copy}>Copy link</Button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass('quiet')}
            >
              Send on WhatsApp
            </a>
            <Button
              variant="quiet"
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
    </section>
  );
}
