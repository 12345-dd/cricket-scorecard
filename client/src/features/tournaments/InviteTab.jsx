import { X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { FormError } from '../../components/PageState.jsx';
import { ShareLink } from '../../components/ShareLink.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { Toggle } from '../../components/Toggle.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';
import { confirmToast, toast } from '../../lib/toast.jsx';

const HEADING = 'mb-1 text-lg font-extrabold text-ink-950 max-lg:hidden';
const TABS = [
  { key: 'captains', label: 'Captains' },
  { key: 'scorers', label: 'Scorers' },
];

function CaptainsCard({ tournament, registration, onChanged, className }) {
  const base = `/tournaments/${tournament.id}/registration`;
  const { run, busy, error } = useAction(async (method, suffix, body) => {
    await request(method, `${base}${suffix}`, body);
    await onChanged();
  });

  return (
    <Card aria-label="Invite captains" className={`min-w-0 flex-1 flex-col ${className}`}>
      <h2 className={HEADING}>Captains</h2>
      <div className="mb-3 h-12 border-b border-zinc-200">
        <Toggle label="Accept new teams" checked={registration.open} onChange={(open) => run('PUT', '', { open })} />
      </div>
      {registration.open && (
        <>
          <p className="mb-3 text-zinc-600 short:max-lg:hidden">Captains open this link to enter their team. You approve each one.</p>
          <ShareLink
            path={`/join/${registration.token}`}
            message={`Enter your team in ${tournament.name}`}
            busy={busy}
            onReset={() => run('POST', '/reset')}
          />
        </>
      )}
      <FormError>{error?.message}</FormError>
    </Card>
  );
}

function ScorersCard({ tournament, scoring, onChanged, className }) {
  const base = `/tournaments/${tournament.id}/scorers`;
  const { run, busy, error } = useAction(async (method, suffix) => {
    await request(method, `${base}${suffix}`);
    await onChanged();
  });
  const reset = () => run('POST', '/reset');

  return (
    <Card aria-label="Invite scorers" className={`min-w-0 flex-1 flex-col ${className}`}>
      <h2 className={HEADING}>Scorers</h2>
      <p className="mb-3 text-zinc-600 short:max-lg:hidden">Anyone who opens this link can be given matches to score.</p>
      {scoring.token ? (
        <ShareLink path={`/score/${scoring.token}`} message={`Score matches in ${tournament.name}`} busy={busy} onReset={reset} />
      ) : (
        <Button disabled={busy} onClick={reset} className="self-start">
          Make a scorer link
        </Button>
      )}
      <FormError>{error?.message}</FormError>
      <div className="mt-2 flex min-h-0 flex-1 flex-col">
        <PagedList
          label="Scorers"
          items={scoring.scorers}
          row={3}
          renderItem={({ id, name, isOrganizer }) => (
            <li key={id} className="flex items-center gap-3 border-b border-zinc-200">
              <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
              {isOrganizer ? (
                <span className="text-sm text-zinc-600">Organizer</span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Remove ${name}`}
                  title={`Remove ${name}`}
                  onClick={async () => {
                    if (await confirmToast(`Remove ${name} as a scorer? Their matches will need someone else.`, { confirmLabel: 'Remove' })) {
                      await run('DELETE', `/${id}`);
                      toast.info('Scorer removed');
                    }
                  }}
                  className="grid size-11 place-items-center rounded-control text-zinc-500 hover:bg-red-50 hover:text-red-700"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              )}
            </li>
          )}
        />
      </div>
    </Card>
  );
}

// Large screens show both. Small screens use tabs.
export function InviteTab({ data, onChanged }) {
  const { tournament, registration, scoring } = data;
  const [tab, setTab] = useState('captains');
  const shownOn = (key) => (tab === key ? 'flex' : 'hidden lg:flex');

  return (
    <>
      <Tabs label="Who to invite" tone="card" items={TABS} value={tab} onChange={setTab} className="lg:hidden" />
      <div className="flex min-h-0 flex-1 gap-5">
        <CaptainsCard tournament={tournament} registration={registration} onChanged={onChanged} className={`self-start ${shownOn('captains')}`} />
        <ScorersCard tournament={tournament} scoring={scoring} onChanged={onChanged} className={shownOn('scorers')} />
      </div>
    </>
  );
}
