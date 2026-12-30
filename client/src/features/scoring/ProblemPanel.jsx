import { computeMatch } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { plural } from '../../lib/format.js';
import { confirmToast, toast } from '../../lib/toast.jsx';
import { scoreLine } from '../matches/score.js';
import { Panel, Tile } from './Panel.jsx';

function lineFor(match, setup, log) {
  try {
    return scoreLine({ ...match, score: computeMatch(setup, log).innings });
  } catch {
    return 'Can’t be shown here';
  }
}

// Shown when the server refuses balls kept on this device.
export function ProblemPanel({ problem, match, setup, log, unsaved, onKeepMine, onForget, onRetry }) {
  if (problem.theirs) {
    const choices = [
      { key: 'mine', label: 'My score', log, confirm: 'Use your score? It replaces the online score for everyone.', act: onKeepMine },
      { key: 'theirs', label: 'Online score', log: problem.theirs, confirm: `Use the online score? This deletes your ${plural(unsaved, 'unsent change')}.`, act: onForget },
    ];
    return (
      <Panel title="Which score is right?" detail="Someone else scored this match before yours was sent">
        <div className="grid min-h-0 flex-1 auto-rows-fr gap-2 sm:gap-3">
          {choices.map((choice) => (
            <Tile
              key={choice.key}
              onClick={async () => {
                if (await confirmToast(choice.confirm, { confirmLabel: 'Confirm' })) choice.act();
              }}
            >
              <span className="block">{choice.label}</span>
              <span className="mt-1 block text-sm font-semibold text-zinc-600 tabular-nums sm:text-base">{lineFor(match, setup, choice.log)}</span>
            </Tile>
          ))}
        </div>
      </Panel>
    );
  }
  return (
    <Panel title="Your score wasn’t accepted" detail={problem.message}>
      <p className="text-zinc-600">{plural(unsaved, 'change')} still kept on this device. Ask the organizer if you’re not sure what happened.</p>
      <div className="mt-auto grid grid-cols-2 gap-2">
        <Button
          variant="danger"
          className="px-3"
          onClick={async () => {
            if (await confirmToast(`Delete your ${plural(unsaved, 'unsent change')}? This can’t be undone.`, { confirmLabel: 'Delete' })) {
              onForget();
              toast.info('Unsent changes discarded');
            }
          }}
        >
          Delete mine
        </Button>
        <Button onClick={onRetry}>Try again</Button>
      </div>
    </Panel>
  );
}
