import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { Modal } from '../../components/Modal.jsx';
import { FormError } from '../../components/PageState.jsx';
import { ROLE_LABELS, RoleIcon } from '../../components/PlayerRole.jsx';
import { Toggle } from '../../components/Toggle.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';

// What one player does in the team. path: the team's API path. onNext opens the next player, if there is one.
// Give it a key, so it starts again for each player.
export function PlayerDialog({ player, path, onSaved, onNext, onClose }) {
  const [role, setRole] = useState(player.role);
  const [isCaptain, setIsCaptain] = useState(player.isCaptain);
  const save = useAction(async (then) => {
    await request('PUT', `${path}/players/${player.id}`, { role, isCaptain });
    await onSaved();
    then();
  });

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
