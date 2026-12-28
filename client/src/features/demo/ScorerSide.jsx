import { Footprints, Hand, RotateCcw, Timer, Undo2, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { canBeOut, DISMISSAL } from '@cricket/shared';
import { Button, buttonClass } from '../../components/Button.jsx';
import { Crest } from '../../components/Crest.jsx';
import { Stage } from '../../components/Stage.jsx';
import { resultText } from '../matches/score.js';
import { DISMISSAL_LABELS, makeBall, PLAIN } from '../scoring/ball.js';
import { Panel, TileGrid } from '../scoring/Panel.jsx';
import { RunPad } from '../scoring/RunPad.jsx';
import { DEMO_WICKETS, wicketFor } from './demo.js';

const ICONS = { [DISMISSAL.BOWLED]: Zap, [DISMISSAL.CAUGHT]: Hand, [DISMISSAL.LBW]: Footprints, [DISMISSAL.RUN_OUT]: Timer };

function Footer({ onUndo, onWicket, onRestart }) {
  const key = 'flex min-h-11 items-center justify-center gap-2 rounded-xl font-bold transition-colors disabled:opacity-35 lg:min-h-12';
  const plain = 'bg-white text-ink-900 ring-1 ring-primary-200 ring-inset enabled:hover:bg-primary-50';
  return (
    <div className="grid shrink-0 grid-cols-[1fr_1.4fr_1fr] gap-1.5 sm:gap-3">
      <button type="button" disabled={!onUndo} onClick={onUndo} className={`${key} ${plain}`}>
        <Undo2 size={18} aria-hidden="true" />
        Undo
      </button>
      <button type="button" onClick={onWicket} className={`${key} bg-red-600 text-white hover:bg-red-700`}>
        Wicket
      </button>
      <button type="button" disabled={!onUndo} onClick={onRestart} className={`${key} ${plain}`}>
        <RotateCcw size={17} aria-hidden="true" />
        Restart
      </button>
    </div>
  );
}

function Finished({ match, onUndo, onRestart }) {
  const { winner } = match.result;
  return (
    <Panel title={resultText(match.result, match)} detail="Now do it for your own league">
      <Stage className="flex-1 gap-3 p-3 max-lg:short:p-1.5">
        <div className="flex items-center gap-5">
          {(winner ? [winner] : ['home', 'away']).map((side) => (
            <Crest key={side} team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-20 motion-safe:animate-pop sm:h-28 short:h-16" />
          ))}
        </div>
      </Stage>
      <Link to="/signup" className={`min-h-12 w-full shrink-0 ${buttonClass('accent')}`}>
        Create your tournament
      </Link>
      <div className="grid shrink-0 grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onUndo}>
          <Undo2 size={18} aria-hidden="true" />
          Undo
        </Button>
        <Button variant="secondary" onClick={onRestart}>
          <RotateCcw size={17} aria-hidden="true" />
          Play again
        </Button>
      </div>
    </Panel>
  );
}

// The scorer's half: the same buttons as in the app.
export function ScorerSide({ match, innings, canUndo, onBall, onUndo, onRestart }) {
  const [mode, setMode] = useState(PLAIN);
  const [isOut, setIsOut] = useState(false);
  const rules = { ...match.rules, ...innings.limits };
  const reset = (action) => () => {
    setMode(PLAIN);
    setIsOut(false);
    action();
  };
  const undo = canUndo ? reset(onUndo) : undefined;
  const record = (what) => reset(() => onBall(makeBall(what.wicket ? { ...PLAIN, kind: mode.kind } : mode, what, rules, innings)))();

  if (match.result) return <Finished match={match} onUndo={undo} onRestart={reset(onRestart)} />;
  if (isOut) {
    return (
      <Panel title="How were they out?" onBack={() => setIsOut(false)}>
        <TileGrid
          options={DEMO_WICKETS.map((kind) => ({
            key: kind,
            label: DISMISSAL_LABELS[kind],
            icon: ICONS[kind],
            disabled: !canBeOut(kind, { kind: mode.kind, freeHit: innings.freeHit }),
            onClick: () => record({ wicket: wicketFor(kind, innings) }),
          }))}
        />
      </Panel>
    );
  }
  return <RunPad mode={mode} onMode={setMode} innings={innings} rules={rules} onRun={record} footer={<Footer onUndo={undo} onWicket={() => setIsOut(true)} onRestart={reset(onRestart)} />} />;
}
