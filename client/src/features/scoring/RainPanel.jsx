import { CircleSlash, CloudRain, Timer } from 'lucide-react';
import { useState } from 'react';
import { EVENT, INNINGS_END } from '@cricket/shared';
import { confirmToast } from '../../lib/toast.jsx';
import { Button } from '../../components/Button.jsx';
import { PlateStepper } from '../../components/PlateStepper.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { Stage } from '../../components/Stage.jsx';
import { plural } from '../../lib/format.js';
import { Panel, TileGrid } from './Panel.jsx';

const MOST_RUNS = 999;

// What stopping the chase now would mean, in words.
function verdict({ runs, parNow }, batting, bowling) {
  if (runs === parNow) return `${batting.name} are level with the par score of ${parNow}, so the match is tied.`;
  const [ahead, by] = runs > parNow ? [batting, runs - parNow] : [bowling, parNow - runs];
  return `The par score is ${parNow} and ${batting.name} have ${runs}, so ${ahead.name} win by ${plural(by, 'run')}.`;
}

// Rain or bad light: play on with fewer overs, stop here, or call the match off.
export function RainPanel({ innings, batting, bowling, isPlayoff, onFewer, onRecord, onBack }) {
  const isChase = innings.target !== null;
  const nothingBowled = innings.legalBalls === 0;
  const stop = async () => {
    const question = isChase
      ? `${verdict(innings, batting, bowling)} End the match now?`
      : `End the innings of ${batting.name} on ${innings.runs}/${innings.wickets}? ${bowling.name} bat next, and DLS sets their target.`;
    if (await confirmToast(question, { confirmLabel: 'End innings' })) onRecord({ type: EVENT.INNINGS_CLOSED, reason: INNINGS_END.STOPPED });
  };
  const abandon = async () => {
    const after = isPlayoff ? 'The team placed higher goes through.' : 'Both teams share the points.';
    if (await confirmToast(`Abandon the match with no result? ${after}`, { confirmLabel: 'Abandon' })) onRecord({ type: EVENT.INNINGS_CLOSED, reason: INNINGS_END.ABANDONED });
  };
  const detail = innings.parNow === null ? 'What happens to the match?' : `DLS par score now is ${innings.parNow}. They have ${innings.runs}`;

  return (
    <Panel title="Rain or bad light" detail={detail} onBack={onBack}>
      <TileGrid
        options={[
          { key: 'fewer', label: isChase ? 'Fewer overs, new target' : 'Play fewer overs', icon: Timer, onClick: onFewer },
          { key: 'stop', label: isChase ? 'End it now, DLS decides' : 'End this innings now', icon: CloudRain, disabled: nothingBowled, onClick: stop },
          { key: 'abandon', label: 'Abandon, no result', icon: CircleSlash, isWide: true, onClick: abandon },
        ]}
      />
    </Panel>
  );
}

// preview(event) returns the innings as it would be after the event.
export function FewerOversPanel({ innings, ballsPerOver, preview, onRecord, onBack }) {
  const now = innings.limits.oversPerInnings;
  const fewest = Math.max(1, Math.ceil(innings.legalBalls / ballsPerOver));
  const isChase = innings.target !== null;
  const [overs, setOvers] = useState(Math.max(fewest, now - 1));
  // Only when the umpires set another target than the one worked out here.
  const [agreed, setAgreed] = useState(null);

  // While a number is being typed, it can be empty or too low.
  const isReady = overs !== '' && overs >= fewest;
  const changed = isReady && overs < now ? preview({ type: EVENT.OVERS_REVISED, overs }) : innings;
  const target = agreed ?? changed.target;
  const isPassed = isChase && innings.runs >= changed.target;
  const isAgreed = agreed !== null && agreed !== changed.target;
  const canSave = isReady && (overs < now || isAgreed) && (!isChase || isPassed || target > innings.runs);

  const limit = changed.limits.maxOversPerBowler;
  const bowlers = limit !== null && limit < innings.limits.maxOversPerBowler ? ` Each bowler can bowl ${plural(limit, 'over')}.` : '';
  const explain = isPassed
    ? `The new target is ${changed.target}, which they have already passed, so they win.`
    : isChase
      ? `${isAgreed ? `Your own target. DLS says ${changed.target}.` : 'Set by DLS. The umpires can change it.'}${bowlers}`
      : `Both teams get this many. DLS sets a fair target when the chase starts.${bowlers}`;

  return (
    <Panel title={isChase ? 'Fewer overs, new target' : 'Play fewer overs'} detail={`${plural(now, 'over')} ${isChase ? 'for this chase' : 'a side'} until now`} onBack={onBack}>
      <div className="flex shrink-0 flex-col sm:gap-1">
        <div className="border-b border-zinc-100 py-1">
          <PlateStepper
            label="Overs in all"
            min={fewest}
            max={now}
            value={overs}
            onChange={(value) => {
              setOvers(value);
              setAgreed(null);
            }}
          />
        </div>
        {isChase && !isPassed && (
          <div className="border-b border-zinc-100 py-1">
            <PlateStepper label="Target" min={innings.runs + 1} max={MOST_RUNS} value={target} onChange={setAgreed} />
          </div>
        )}
      </div>
      <Stage className="min-h-0 flex-1 gap-2 px-3 py-2 sm:gap-4 max-sm:short:py-0.5">
        <p className="font-bold text-highlight-400 max-sm:short:hidden sm:text-lg">{isChase ? 'New target' : 'Overs a side'}</p>
        <div className="max-sm:short:hidden">
          <PlateText value={(isChase ? (isPassed ? changed.target : target) : overs) || '–'} tone="highlight" size="md" />
        </div>
        <p role="status" className="max-w-md text-sm leading-snug font-semibold sm:text-base">
          {explain}
        </p>
      </Stage>
      <Button disabled={!canSave} onClick={() => onRecord({ type: EVENT.OVERS_REVISED, overs, ...(isAgreed && { target: agreed }) })} className="w-full">
        {isPassed ? 'Save and finish the match' : 'Save and play on'}
      </Button>
    </Panel>
  );
}
