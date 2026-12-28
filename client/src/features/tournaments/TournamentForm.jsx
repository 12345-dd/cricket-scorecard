import { Award, BrickWall, Check, CirclePlus, MapPin, SlidersHorizontal, Swords, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_FORMAT, DEFAULT_POINTS, fieldErrors, FORMAT, RULES_PRESETS, tournamentSchema } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { FormError } from '../../components/PageState.jsx';
import { PlateStepper } from '../../components/PlateStepper.jsx';
import { SettingRows } from '../../components/SettingRows.jsx';
import { Stadium } from '../../components/Stadium.jsx';
import { TextField } from '../../components/TextField.jsx';
import { useAction } from '../../lib/useAction.js';
import { MatchesStep } from './MatchesStep.jsx';
import { ExtrasRules, FormatRules } from './RulesFields.jsx';
import { PresetPicker } from './PresetPicker.jsx';
import { TournamentPreview } from './TournamentPreview.jsx';
import { WallZones } from './WallZones.jsx';

const BLANK = {
  name: '',
  venue: '',
  startsOn: null,
  rules: RULES_PRESETS.BOX_CRICKET,
  points: DEFAULT_POINTS,
  format: DEFAULT_FORMAT,
};
// Rules that tournaments saved earlier do not have.
const ADDED_LATER = { extraBowlers: 0, extraBowlerOvers: null };
// owns: the start of each field name shown on that step.
const ALL_STEPS = [
  { label: 'Details', icon: Trophy, title: 'Name your tournament', hint: 'And say what kind of cricket it is', owns: ['name', 'venue', 'startsOn'] },
  { label: 'Matches', icon: Swords, title: 'Choose how the title is won', hint: 'Who plays whom, how often, and what comes after the league', owns: ['format'] },
  { label: 'Overs', icon: SlidersHorizontal, title: 'Set the players and overs', hint: 'How long each innings is, and who can bowl', owns: ['rules.playersPerSide', 'rules.oversPerInnings', 'rules.ballsPerOver', 'rules.maxOversPerBowler', 'rules.extraBowler'] },
  { label: 'Extras', icon: CirclePlus, title: 'Decide what extras cost', hint: 'Wides, no-balls and your house rules', owns: ['rules.wideRuns', 'rules.noBallRuns', 'rules.wicketPenaltyRuns'] },
  { label: 'Walls', icon: BrickWall, title: 'Give runs for the walls', hint: 'For box cricket. Leave it empty if there are none', owns: ['rules.wallZones'] },
  { label: 'Points', icon: Award, title: 'Share out the points', hint: 'What each result adds to the table', owns: ['points'] },
];
// A knockout has no table, so no points.
const stepsFor = ({ type }) => (type === FORMAT.KNOCKOUT ? ALL_STEPS.filter(({ label }) => label !== 'Points') : ALL_STEPS);
// Next and Create share a place on screen, so a quick second tap must not create the tournament.
const DOUBLE_TAP_MS = 400;

const hasError = (errors, { owns }) =>
  Object.keys(errors).some((field) => owns.some((start) => field.startsWith(start)));

function findErrors(values) {
  const result = tournamentSchema.safeParse(values);
  return result.success ? {} : fieldErrors(result.error);
}

// The steps as stops along a line. The line is gold up to the current one.
function StepNav({ steps, step, errors, onGo }) {
  return (
    <ol className="flex shrink-0">
      {steps.map((item, index) => {
        const { label, icon: Icon } = item;
        const active = index === step;
        const done = index < step;
        const wrong = hasError(errors, item);
        return (
          <li key={label} className="relative flex flex-1 justify-center">
            {index > 0 && <span aria-hidden="true" className={`absolute top-5 right-1/2 h-1 w-full -translate-y-1/2 ${index <= step ? 'bg-highlight-400' : 'bg-white/25'}`} />}
            <button
              type="button"
              aria-current={active ? 'step' : undefined}
              aria-label={`${index + 1}. ${label}${wrong ? ', needs fixing' : ''}`}
              onClick={() => onGo(index)}
              className="group relative z-10 flex min-w-11 flex-col items-center gap-1 rounded-lg text-sm leading-tight max-sm:text-xs"
            >
              <span
                className={`grid size-10 place-items-center rounded-full ring-4 transition-colors ${
                  active ? 'bg-white text-primary-700' : done ? 'bg-highlight-400 text-ink-950' : 'bg-primary-700 text-zinc-200 group-hover:bg-primary-600'
                } ${wrong ? 'ring-red-500' : active ? 'ring-highlight-400' : 'ring-ink-950/40'}`}
              >
                {done && !wrong ? <Check size={19} strokeWidth={3} aria-hidden="true" /> : <Icon size={19} aria-hidden="true" />}
              </span>
              <span className={active ? 'font-extrabold text-highlight-400' : 'font-semibold text-zinc-200'}>{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// One step on screen at a time. A saved tournament can be saved from any step.
export function TournamentForm({ initial, submitLabel, onSubmit }) {
  const [values, setValues] = useState(() => (initial ? { ...BLANK, ...initial, rules: { ...ADDED_LATER, ...initial.rules } } : BLANK));
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState(0);
  // Changes each time the form should move the cursor to the first problem.
  const [attempt, setAttempt] = useState(0);
  const { run, busy, error } = useAction(onSubmit);
  const panel = useRef(null);
  const movedAt = useRef(0);
  const steps = stepsFor(values.format);
  const last = steps.length - 1;
  const current = steps[step];
  const finishes = Boolean(initial) || step === last;

  useEffect(() => {
    if (attempt === 0) return undefined;
    // Wait for the messages to appear.
    const frame = requestAnimationFrame(() => panel.current?.querySelector('[aria-invalid=true]')?.focus());
    return () => cancelAnimationFrame(frame);
  }, [attempt]);

  function set(change) {
    const next = { ...values, ...change };
    setValues(next);
    // Once problems are showing, each one clears as soon as it is fixed.
    if (Object.keys(errors).length > 0) setErrors(findErrors(next));
  }

  function goTo(next) {
    movedAt.current = Date.now();
    setStep(next);
    panel.current.focus({ preventScroll: true });
  }

  function showErrors(found, at) {
    setErrors(found);
    setStep(at);
    setAttempt((count) => count + 1);
  }

  async function submit(event) {
    event.preventDefault();
    if (Date.now() - movedAt.current < DOUBLE_TAP_MS) return;
    const found = findErrors(values);
    if (!finishes) {
      if (hasError(found, current)) showErrors(found, step);
      else goTo(step + 1);
      return;
    }
    if (Object.keys(found).length > 0) {
      showErrors(found, Math.max(0, steps.findIndex((item) => hasError(found, item))));
      return;
    }
    setErrors({});
    await run(tournamentSchema.parse(values));
  }

  const rulesProps = { rules: values.rules, errors, onChange: (rules) => set({ rules }) };
  const points = (key, label) => {
    const problem = errors[`points.${key}`];
    const change = (value) => set({ points: { ...values.points, [key]: value } });
    return {
      key,
      error: problem,
      content: <PlateStepper label={label} max={10} value={values.points[key]} error={problem} onChange={change} />,
    };
  };

  return (
    <div className="flex min-h-0 flex-1 gap-5">
      <form noValidate onSubmit={submit} className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-ink-950/5">
        <header className="on-primary relative isolate shrink-0 overflow-hidden bg-panel px-2 pt-3 pb-2.5 text-white sm:px-6 sm:pt-5 sm:pb-4 short:pt-2.5 short:pb-2">
          <Stadium className="w-full opacity-60 [mask-image:linear-gradient(to_top,black_30%,transparent)]" />
          <StepNav steps={steps} step={step} errors={errors} onGo={goTo} />
          <div className="mt-4 text-center max-sm:hidden short:hidden">
            <h2 className="font-display text-3xl leading-tight font-black">{current.title}</h2>
            <p className="mt-0.5 text-zinc-200">{current.hint}</p>
          </div>
        </header>
        <div
          ref={panel}
          tabIndex={-1}
          role="group"
          aria-label={current.label}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 py-2 outline-none sm:px-6 sm:py-4 short:py-2"
        >
          {current.label === 'Details' && (
            <div className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-4 short:gap-2">
              <TextField label="Tournament name" icon={Trophy} placeholder="Sunday Smash Cup" value={values.name} error={errors.name} onChange={({ target }) => set({ name: target.value })} />
              <div className="grid grid-cols-2 items-start gap-2 sm:gap-4">
                <TextField label="Ground (optional)" icon={MapPin} value={values.venue} error={errors.venue} onChange={({ target }) => set({ venue: target.value })} />
                <TextField label="First day (optional)" type="date" value={values.startsOn ?? ''} error={errors.startsOn} onChange={({ target }) => set({ startsOn: target.value || null })} />
              </div>
              <PresetPicker rules={values.rules} onPick={(rules) => set({ rules })} />
            </div>
          )}
          {current.label === 'Matches' && <MatchesStep format={values.format} errors={errors} onChange={(format) => set({ format })} />}
          {current.label === 'Overs' && <FormatRules {...rulesProps} />}
          {current.label === 'Extras' && <ExtrasRules {...rulesProps} />}
          {current.label === 'Walls' && (
            <WallZones
              zones={values.rules.wallZones}
              errors={errors}
              onChange={(wallZones) => set({ rules: { ...values.rules, wallZones } })}
            />
          )}
          {current.label === 'Points' && (
            <SettingRows label="Points" rows={[points('win', 'Win'), points('shared', 'Tie or abandoned'), points('loss', 'Loss')]} />
          )}
        </div>
        <div className="shrink-0 space-y-2 border-t border-zinc-100 px-3.5 py-2.5 sm:px-6 sm:py-3.5 short:py-2">
          <FormError>{Object.keys(errors).length > 0 ? 'Fix the fields marked in red' : error?.message}</FormError>
          <div className="flex justify-between gap-2">
            <Button variant="secondary" disabled={step === 0} onClick={() => goTo(step - 1)}>
              Back
            </Button>
            <div className="flex gap-2">
              {initial && step < last && (
                <Button variant="secondary" onClick={() => goTo(step + 1)}>
                  Next
                </Button>
              )}
              <Button type="submit" disabled={busy}>
                {busy ? 'Saving…' : finishes ? submitLabel : 'Next'}
              </Button>
            </div>
          </div>
        </div>
      </form>

      <TournamentPreview values={values} step={current.label} />
    </div>
  );
}
