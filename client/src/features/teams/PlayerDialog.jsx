import { IdCard, UserCheck, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { Modal } from '../../components/Modal.jsx';
import { ShareLink } from '../../components/ShareLink.jsx';
import { FormError } from '../../components/PageState.jsx';
import { ROLE_LABELS, RoleIcon } from '../../components/PlayerRole.jsx';
import { Toggle } from '../../components/Toggle.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';
import { confirmToast, toast } from '../../lib/toast.jsx';

// The private link for a player to claim their name, so their matches count in their own career.
function PlayerLink({ player, path, canBeMe, onOpen, onSaved, onClose }) {
  const open = useAction(async () => onOpen((await request('POST', `${path}/players/${player.id}/link`)).token));
  const claim = useAction(async () => {
    await request('POST', `${path}/players/${player.id}/me`);
    await onSaved();
  });
  const unlink = useAction(async () => {
    await request('DELETE', `${path}/players/${player.id}/link`);
    await onSaved();
    onClose();
  });
  return (
    <>
      {player.isLinked ? (
        <div className="flex min-h-11 items-center gap-2 text-sm font-semibold text-zinc-600">
          <UserCheck size={18} aria-hidden="true" className="text-primary-600" />
          <span className="flex-1">{player.isMe ? 'This is you' : 'Linked to their account'}</span>
          <Button
            variant="danger"
            className="px-3.5"
            disabled={unlink.busy}
            onClick={async () => {
              const msg = player.isMe
                ? 'Unlink yourself? These matches leave your career.'
                : `Unlink ${player.name}? They will no longer see this tournament, and its matches leave their career.`;
              if (await confirmToast(msg, { confirmLabel: 'Unlink' })) {
                await unlink.run();
                toast.info('Player unlinked');
              }
            }}
          >
            Unlink
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          {canBeMe && (
            <Button variant="secondary" disabled={claim.busy} onClick={() => claim.run()} className="flex-1 px-3">
              <UserRound size={18} aria-hidden="true" />
              This is me
            </Button>
          )}
          <Button variant="secondary" disabled={open.busy} onClick={() => open.run()} className="flex-1 px-3">
            <IdCard size={18} aria-hidden="true" />
            Get their stats link
          </Button>
        </div>
      )}
      <FormError>{(open.error ?? claim.error ?? unlink.error)?.message}</FormError>
    </>
  );
}

// What one player does in the team. path: the team's API path. onNext opens the next player, if there is one.
// canLink: the team is approved, so its players can claim their names. canBeMe: the person looking has not claimed one. Give it a key, so it starts again for each player.
export function PlayerDialog({ player, path, canLink, canBeMe, onSaved, onNext, onClose }) {
  const [role, setRole] = useState(player.role);
  const [isCaptain, setIsCaptain] = useState(player.isCaptain);
  // Set while their link is shown, in place of the choices.
  const [token, setToken] = useState(null);
  const save = useAction(async (then) => {
    await request('PUT', `${path}/players/${player.id}`, { role, isCaptain });
    await onSaved();
    then();
  });

  if (token) {
    return (
      <Modal title={player.name} onClose={() => setToken(null)}>
        <p className="mb-4 text-zinc-600">Send this link only to {player.name}. It works once, and their matches then count in their own career.</p>
        <ShareLink path={`/player/${token}`} message={`${player.name}, claim your cricket stats`} />
      </Modal>
    );
  }

  return (
    <Modal title={player.name} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div role="group" aria-label="Role" className="grid grid-cols-2 gap-2">
          {Object.entries(ROLE_LABELS).map(([key, label]) => {
            const picked = key === role;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={picked}
                onClick={() => setRole(picked ? null : key)}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 font-bold transition-colors sm:min-h-20 ${picked ? 'bg-primary-600 text-white' : 'bg-primary-50 text-ink-900 hover:bg-primary-100'}`}
              >
                <RoleIcon role={key} className={`size-7 ${picked ? 'text-highlight-400' : 'text-primary-600'}`} />
                {label}
              </button>
            );
          })}
        </div>
        <div className="h-12">
          <Toggle label="Captain" detail="Each team has one" checked={isCaptain} onChange={setIsCaptain} />
        </div>
        {canLink && <PlayerLink player={player} path={path} canBeMe={canBeMe} onOpen={setToken} onSaved={onSaved} onClose={onClose} />}
        <FormError>{save.error?.message}</FormError>
        <div className="flex gap-2">
          <Button variant={onNext ? 'secondary' : 'primary'} disabled={save.busy} onClick={() => save.run(onClose)} className="flex-1 px-3">
            Save
          </Button>
          {onNext && (
            <Button disabled={save.busy} onClick={() => save.run(onNext)} className="flex-1 px-3">
              Save, next player
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
