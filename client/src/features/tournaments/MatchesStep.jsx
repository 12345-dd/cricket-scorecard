import { bracketFor, fewestLeagueMatches, FORMAT, formatPlan, MAX_MEETINGS, MAX_TEAMS, mostLeagueMatches, PLAYOFFS } from '@cricket/shared';
import { PictureChoice } from '../../components/PictureChoice.jsx';
import { PlateStepper } from '../../components/PlateStepper.jsx';
import { SettingRows } from '../../components/SettingRows.jsx';
import { plural } from '../../lib/format.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';

const Box = ({ x, y, gold }) => <rect x={x} y={y} width="26" height="11" rx="2.500" className={gold ? 'fill-current' : 'fill-current opacity-25'} stroke="none" />;

// A table; a table that leads to a final; and a bracket.
const TablePicture = () => (
  <>
    {[10, 24, 38, 52].map((y, index) => (
      <rect key={y} x="24" y={y} width="72" height="10" rx="2.500" className={index === 0 ? 'fill-current' : 'fill-current opacity-25'} stroke="none" />
    ))}
  </>
);
const PlayoffsPicture = () => (
  <>
    {[10, 24, 38, 52].map((y, index) => (
      <rect key={y} x="6" y={y} width="40" height="10" rx="2.500" className={index < 2 ? 'fill-current opacity-60' : 'fill-current opacity-25'} stroke="none" />
    ))}
    <path d="M48 15H62V36H74M48 29H62" strokeWidth="2" />
    <rect x="76" y="27" width="38" height="18" rx="3" className="fill-current" stroke="none" />
  </>
);
const KnockoutPicture = () => (
  <>
    {[6, 22, 39, 55].map((y) => <Box key={y} x="6" y={y} />)}
    <path d="M32 11.500H39V27.500H32M39 19.500H46M32 44.500H39V60.500H32M39 52.500H46M73 19.500H80V52.500H73M80 36H87" strokeWidth="2" />
    <Box x="47" y="14" />
    <Box x="47" y="47" />
    <Box x="88" y="30.500" gold />
  </>
);

const TYPES = [
  { key: FORMAT.LEAGUE, label: 'League', detail: 'Top of the table wins', Picture: TablePicture },
  { key: FORMAT.LEAGUE_PLAYOFFS, label: 'League + playoffs', detail: 'The best play a final', Picture: PlayoffsPicture },
  { key: FORMAT.KNOCKOUT, label: 'Knockout', detail: 'Lose once and you’re out', Picture: KnockoutPicture },
];

const PLAYOFF_CHOICES = [
  { key: PLAYOFFS.FINAL, label: 'Final' },
  { key: PLAYOFFS.SEMIS, label: 'Semis' },
  { key: PLAYOFFS.QUALIFIERS, label: 'Qualifiers' },
];

function PlayoffChoice({ value, onChange, few }) {
  return (
    <div role="group" aria-label="Playoffs" className="flex h-full items-center justify-between gap-3">
      <div className="min-w-0 leading-tight">
        <p className="font-semibold max-sm:sr-only">Playoffs</p>
        {few && <p className="text-xs text-zinc-600 max-sm:hidden">4 teams for more</p>}
      </div>
      <div className="flex gap-1 rounded-xl bg-primary-50 p-1 max-sm:flex-1">
        {PLAYOFF_CHOICES.map(({ key, label }) => {
          const active = few ? key === PLAYOFFS.FINAL : key === value;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              disabled={few && !active}
              onClick={() => onChange(key)}
              className={`min-h-10 rounded-lg px-2.5 text-sm font-bold transition-colors disabled:opacity-40 max-sm:flex-1 ${active ? 'bg-primary-600 text-white' : 'text-ink-900 enabled:hover:bg-primary-100'}`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Total({ format, teams }) {
  const { league, playoffs, total, perTeam: [fewest, most] } = formatPlan(format, teams);
  const parts = format.type === FORMAT.KNOCKOUT
    ? 'Drawn at random when teams are in'
    : [`${league} league${playoffs > 0 ? ` + ${playoffs} playoff` : ''}`, `${fewest === most ? most : `${fewest} or ${most}`} each`].join(', ');
  return (
    <p role="status" className="flex shrink-0 items-center gap-3 rounded-xl bg-highlight-400/20 px-3 py-1.5 leading-tight tabular-nums sm:py-2.5">
      <b className="text-lg font-extrabold whitespace-nowrap text-ink-950 sm:text-2xl">{plural(total, 'match', 'matches')}</b>
      <span className="min-w-0 text-sm font-semibold text-zinc-700">{parts}</span>
    </p>
  );
}

// How the matches are arranged: the kind of tournament, how often teams meet, and what follows the league.
export function MatchesStep({ format, errors, onChange }) {
  const isTiny = useMediaQuery('(max-width: 39.99rem) and (max-height: 40rem)');
  const teams = Number(format.teams) || 0;
  const most = mostLeagueMatches(Math.max(2, teams), Number(format.meetings) || 1);
  const fewest = fewestLeagueMatches(Math.max(2, teams));
  const isKnockout = format.type === FORMAT.KNOCKOUT;

  function set(change) {
    const next = { ...format, ...change };
    // A limit that no longer fits is dropped, or raised so that every team plays.
    if (next.leagueMatches !== null && !('leagueMatches' in change)) {
      const count = Number(next.teams) || 2;
      const limit = Math.max(next.leagueMatches, fewestLeagueMatches(count));
      next.leagueMatches = limit >= mostLeagueMatches(count, Number(next.meetings) || 1) ? null : limit;
    }
    onChange(next);
  }
  const stepper = (key, label, props) => {
    const error = errors[`format.${key}`];
    return { key, error, content: <PlateStepper label={label} value={format[key]} error={error} onChange={(value) => set({ [key]: value })} {...props} /> };
  };

  const rows = [
    stepper('teams', 'Teams', { min: 2, max: MAX_TEAMS }),
    !isKnockout && stepper('meetings', 'Times teams meet', { min: 1, max: MAX_MEETINGS }),
    !isKnockout &&
      stepper('leagueMatches', 'League matches', {
        min: fewest, max: most, value: format.leagueMatches ?? most,
        onChange: (value) => set({ leagueMatches: value === most ? null : value }),
      }),
    format.type === FORMAT.LEAGUE_PLAYOFFS && {
      key: 'playoffs',
      content: <PlayoffChoice value={format.playoffs} few={teams < 4} onChange={(playoffs) => set({ playoffs })} />,
    },
  ].filter(Boolean);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-4 short:gap-2">
      <fieldset className="flex max-h-64 min-h-18 flex-1 flex-col max-sm:short:h-13 max-sm:short:min-h-0 max-sm:short:flex-none">
        <legend className="sr-only">Kind of tournament</legend>
        <div className="grid min-h-0 flex-1 grid-cols-3 gap-2 sm:gap-4">
          {TYPES.map(({ key, label, detail, Picture }) => (
            <PictureChoice key={key} compact label={label} detail={detail} selected={format.type === key} onPick={() => set({ type: key })}>
              <Picture />
            </PictureChoice>
          ))}
        </div>
      </fieldset>
      {!isTiny && <Total format={format} teams={teams} />}
      <div className="flex min-h-0 flex-[1.4] flex-col">
        <SettingRows
          label="Matches"
          rows={rows}
          action={isTiny && <b role="status" className="ml-auto rounded-lg bg-highlight-400/20 px-3 py-2 font-extrabold text-ink-950 tabular-nums">{plural(formatPlan(format, teams).total, 'match', 'matches')}</b>}
        />
      </div>
    </div>
  );
}

// The way to the title in a few words: League, Semi-finals, Final.
export function titleRoute(format, teams) {
  if (format.type === FORMAT.LEAGUE) return ['League', 'Champion'];
  if (format.type === FORMAT.KNOCKOUT) return ['Draw', 'Knockout', 'Final'];
  const rounds = bracketFor(format, teams).length;
  return ['League', rounds === 3 && 'Semi-finals', rounds === 4 && 'Qualifiers', 'Final'].filter(Boolean);
}
