import { MonitorPlay } from 'lucide-react';
import { useState } from 'react';
import { Button, buttonClass } from '../../components/Button.jsx';
import { FormError } from '../../components/PageState.jsx';
import { ShareLink } from '../../components/ShareLink.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';

const STEPS = ['In OBS, add a Browser source and paste this link', 'Set the width to 1920 and the height to 1080', 'Keep it above your camera in the list of sources'];

// The private link for OBS. path: of the match in the API. onOpen(true) once the link is showing.
export function OverlayLink({ match, path, isOpen, onOpen }) {
  const [token, setToken] = useState(null);
  const { run, busy, error } = useAction(async (suffix = '') => {
    setToken((await request('POST', `${path}/overlay${suffix}`)).token);
    onOpen(true);
  });
  if (!isOpen || !token) {
    return (
      <>
        <Button variant="secondary" disabled={busy} onClick={() => run()} className="mt-2 w-full">
          <MonitorPlay size={18} aria-hidden="true" />
          Show it on a live stream
        </Button>
        <FormError>{error?.message}</FormError>
      </>
    );
  }
  const link = `/overlay/${match.id}?token=${token}`;
  return (
    <>
      <ol className="mb-4 space-y-2">
        {STEPS.map((step, index) => (
          <li key={step} className="flex items-center gap-3 leading-snug text-zinc-700">
            <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-highlight-400 text-sm font-extrabold text-ink-950">{index + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <ShareLink path={link} message={`${match.home.name} v ${match.away.name}, overlay for OBS`} busy={busy} onReset={() => run('/reset')} />
      <a href={`${link}&preview`} target="_blank" rel="noreferrer" className={`mt-3 w-full ${buttonClass('secondary')}`}>
        <MonitorPlay size={18} aria-hidden="true" />
        See a preview
      </a>
      <FormError>{error?.message}</FormError>
    </>
  );
}
