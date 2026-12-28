import { RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PLAYER_ROLE, TOSS_DECISION } from '@cricket/shared';
import { buttonClass, IconButton } from '../../components/Button.jsx';
import { Crest } from '../../components/Crest.jsx';
import { RoleIcon } from '../../components/PlayerRole.jsx';
import { Stadium } from '../../components/Stadium.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { Coin, CoinFace, FACE, FACE_LABELS } from './Coin.jsx';
import { otherSide } from './score.js';

const SIDES = ['home', 'away'];
// As long as the animations in index.css.
const RISE_MS = 1300;
const FALL_MS = 1800;
const MODES = [
  { key: 'coin', label: 'Toss a coin' },
  { key: 'manual', label: 'Already tossed' },
];
const GLASS = 'bg-white/12 text-white ring-1 ring-white/25 ring-inset hover:bg-white/20';

// Decided only once the call is made, by the browser's secure random numbers.
const flip = () => (crypto.getRandomValues(new Uint8Array(1))[0] < 128 ? FACE.HEADS : FACE.TAILS);

function TeamButton({ match, side, picked, onPick }) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      onClick={onPick}
      className={`flex min-h-13 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-xl px-3 leading-tight font-bold transition-colors ${picked ? 'bg-white text-ink-950' : GLASS}`}
    >
      <Crest team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-9" />
      <span className="line-clamp-2 min-w-0 text-left">{match[side].name}</span>
    </button>
  );
}

function Decision({ match, winner, value, onChange }) {
  const options = [
    { key: TOSS_DECISION.BAT, label: 'Bat first', role: PLAYER_ROLE.BATTER },
    { key: TOSS_DECISION.BOWL, label: 'Bowl first', role: PLAYER_ROLE.BOWLER },
  ];
  return (
    <div role="group" aria-label={`${match[winner].name} chose to`} className="flex gap-2 sm:gap-3">
      {options.map(({ key, label, role }) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`flex min-h-13 flex-1 items-center justify-center gap-2.5 rounded-xl px-3 text-lg font-extrabold transition-colors ${value === key ? 'bg-highlight-400 text-ink-950' : GLASS}`}
        >
          <RoleIcon role={role} className="size-6" />
          {label}
        </button>
      ))}
    </div>
  );
}

// The toss, on the scoreboard panel: { winner, decision }. A coin can be tossed here, or a real toss entered.
export function CoinToss({ match, value: { winner, decision }, onChange }) {
  const [mode, setMode] = useState(winner ? 'manual' : 'coin');
  const [phase, setPhase] = useState('ready');
  // By custom, the visiting captain calls.
  const [caller, setCaller] = useState('away');
  const [call, setCall] = useState(null);
  const [face, setFace] = useState(FACE.HEADS);

  useEffect(() => {
    if (phase !== 'rising' && phase !== 'falling') return undefined;
    const timer = setTimeout(
      () => {
        setPhase(phase === 'rising' ? 'calling' : 'landed');
        if (phase === 'falling') onChange({ winner: call === face ? caller : otherSide(caller), decision: null });
      },
      phase === 'rising' ? RISE_MS : FALL_MS,
    );
    return () => clearTimeout(timer);
    // Only the phase starts a timer. The rest cannot change while the coin is moving.
  }, [phase]);

  const inAir = ['rising', 'calling', 'falling'].includes(phase);
  const landed = phase === 'landed';
  function startAgain() {
    setPhase('ready');
    setCall(null);
    onChange({ winner: null, decision: null });
  }

  function toss() {
    // Also clears any message about the toss.
    onChange({ winner: null, decision: null });
    setPhase('rising');
  }

  function message() {
    if (mode === 'manual') return winner ? `What did ${match[winner].name} choose?` : 'Who won the toss?';
    if (phase === 'ready') return `${match[caller].name} will call`;
    if (phase === 'rising') return 'The coin is up';
    if (phase === 'calling') return `${match[caller].name}, heads or tails?`;
    if (phase === 'falling') return `${match[caller].shortName} called ${FACE_LABELS[call].toLowerCase()}`;
    return `${match[winner ?? caller].name} won the toss`;
  }

  return (
    <section aria-label="Toss" className="on-primary relative isolate flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-panel text-white shadow-lg shadow-ink-950/20">
      <Stadium className="w-full opacity-70 [mask-image:linear-gradient(to_bottom,transparent,black_60%)]" />
      {/* Out of the way while the coin flies over it. */}
      <div className={`flex shrink-0 items-center justify-between gap-2 p-2.5 transition-opacity sm:p-4 ${inAir ? 'invisible opacity-0' : ''}`}>
        <Tabs
          label="How to toss"
          items={MODES}
          value={mode}
          onChange={(next) => {
            if (next === mode || inAir) return;
            setMode(next);
            startAgain();
          }}
        />
        {mode === 'coin' && landed && <IconButton icon={RotateCcw} label="Toss again" onClick={startAgain} />}
      </div>

      {/* Reaches up behind the tabs, so the coin has the whole panel to fly in. */}
      <div className="pointer-events-none relative -mt-15 min-h-0 flex-1 [container-type:size] sm:-mt-20">
        {SIDES.map((side) => {
          const won = winner === side && (landed || mode === 'manual');
          const lost = winner === otherSide(side) && (landed || mode === 'manual');
          return (
            <div
              key={side}
              className={`absolute bottom-[4cqh] flex w-1/3 flex-col items-center gap-2 text-center transition-opacity max-sm:short:gap-1 duration-500 ${side === 'home' ? 'left-0' : 'right-0'} ${lost ? 'opacity-45' : ''}`}
            >
              <Crest team={match[side]} opponent={side === 'away' ? match.home : undefined} className={`h-[min(36cqh,9rem)] max-sm:short:h-[28cqh] origin-bottom transition-[scale] duration-500 ${won ? 'scale-120 motion-safe:animate-pop' : ''}`} />
              <span className="line-clamp-2 min-h-9 px-2 text-sm leading-tight font-bold max-sm:short:line-clamp-1 max-sm:short:min-h-0 sm:min-h-6 sm:text-lg">{match[side].name}</span>
            </div>
          );
        })}
        {mode === 'coin' ? <Coin phase={phase} face={face} /> : (
          <span aria-hidden="true" className="absolute bottom-[20cqh] left-1/2 -translate-x-1/2 font-display text-5xl text-highlight-400 italic">
            v
          </span>
        )}
      </div>

      {/* One height throughout, so the coin never jumps when the buttons change. */}
      <div className="mx-auto flex h-41 w-full max-w-2xl shrink-0 flex-col justify-end gap-2.5 p-3 sm:h-44 sm:p-5">
        <div role="status" className="text-center leading-tight">
          {landed && <p className="text-sm font-bold text-highlight-400">It’s {FACE_LABELS[face].toLowerCase()}</p>}
          <p className="line-clamp-2 text-lg font-extrabold sm:text-2xl">{message()}</p>
        </div>
        {mode === 'manual' && !winner && (
          <div className="flex gap-2 sm:gap-3">
            {SIDES.map((side) => (
              <TeamButton key={side} match={match} side={side} picked={false} onPick={() => onChange({ winner: side, decision: null })} />
            ))}
          </div>
        )}
        {winner && (mode === 'manual' || landed) && (
          <div className="flex flex-col gap-1">
            <Decision match={match} winner={winner} value={decision} onChange={(next) => onChange({ winner, decision: next })} />
            {mode === 'manual' && (
              <button type="button" onClick={startAgain} className="min-h-10 self-center rounded-control px-3 text-sm font-semibold underline underline-offset-4">
                Change the winner
              </button>
            )}
          </div>
        )}
        {mode === 'coin' && phase === 'ready' && (
          <div className="flex gap-2 sm:gap-3">
            <button type="button" onClick={() => setCaller(otherSide(caller))} className={`min-h-13 flex-1 rounded-xl px-3 font-bold ${GLASS}`}>
              Let {match[otherSide(caller)].shortName} call
            </button>
            <button type="button" onClick={toss} className={`${buttonClass('accent')} min-h-13 flex-[1.4] rounded-xl text-lg`}>
              Toss the coin
            </button>
          </div>
        )}
        {mode === 'coin' && (phase === 'rising' || phase === 'falling') && <div className="h-13 shrink-0" />}
        {mode === 'coin' && phase === 'calling' && (
          <div className="flex gap-2 sm:gap-3">
            {Object.values(FACE).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => {
                  setCall(choice);
                  setFace(flip());
                  setPhase('falling');
                }}
                className="flex min-h-13 flex-1 items-center justify-center gap-3 rounded-xl bg-white text-lg font-extrabold text-ink-950 transition-colors hover:bg-highlight-300 motion-safe:animate-pop"
              >
                <CoinFace face={choice} className="size-9" />
                {FACE_LABELS[choice]}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
