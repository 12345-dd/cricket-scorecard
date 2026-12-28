import { useEffect, useRef, useState } from 'react';
import { DEFAULT_POINTS, fieldErrors, RULES_PRESETS, tournamentSchema } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { FormError } from '../../components/PageState.jsx';
import { PlateStepper } from '../../components/PlateStepper.jsx';
import { SettingRows } from '../../components/SettingRows.jsx';
import { TextField } from '../../components/TextField.jsx';
import { useAction } from '../../lib/useAction.js';
import { ExtrasRules, FormatRules } from './RulesFields.jsx';
import { RulesList } from './RulesList.jsx';
import { WallZones } from './WallZones.jsx';

const PRESETS = [
  { key: 'BOX_CRICKET', label: 'Box cricket', detail: '8 a side, 6 overs' },
  { key: 'ICC_T20', label: 'Standard T20', detail: '11 a side, 20 overs' },
];
const BLANK = {
  name: '',
  venue: '',
  startsOn: null,
  rules: RULES_PRESETS.BOX_CRICKET,
  points: DEFAULT_POINTS,
};
// Rules that tournaments saved earlier do not have.
const ADDED_LATER = { extraBowlers: 0, extraBowlerOvers: null };
// owns: the start of each field name shown on that step.
const STEPS = [
  { label: 'Details', owns: ['name', 'venue', 'startsOn'] },
  { label: 'Format', owns: ['rules.playersPerSide', 'rules.oversPerInnings', 'rules.ballsPerOver', 'rules.maxOversPerBowler', 'rules.extraBowler'] },
  { label: 'Extras', owns: ['rules.wideRuns', 'rules.noBallRuns', 'rules.wicketPenaltyRuns'] },
  { label: 'Walls', owns: ['rules.wallZones'] },
  { label: 'Points', owns: ['points'] },
];
const LAST = STEPS.length - 1;
// Next and Create share a place on screen, so a quick second tap must not create the tournament.
const DOUBLE_TAP_MS = 400;

const sameRules = (rules, preset) => Object.keys(preset).every((key) => JSON.stringify(rules[key]) === JSON.stringify(preset[key]));
const hasError = (errors, step) =>
  Object.keys(errors).some((field) => STEPS[step].owns.some((start) => field.startsWith(start)));

function findErrors(values) {
  const result = tournamentSchema.safeParse(values);
  return result.success ? {} : fieldErrors(result.error);
}

function StepNav({ step, errors, onGo }) {
  return (
    <ol className="flex shrink-0 gap-1.5 sm:gap-2">
      {STEPS.map(({ label }, index) => {
        const active = index === step;
        const wrong = hasError(errors, index);
        return (
          <li key={label} className={active ? 'flex-1 sm:flex-none' : ''}>
            <button
              type="button"
              aria-current={active ? 'step' : undefined}
              aria-label={`${index + 1}. ${label}${wrong ? ', needs fixing' : ''}`}
              onClick={() => onGo(index)}
              className={`flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-3 text-[15px] font-bold transition-colors ${
                active ? 'w-full bg-primary-600 text-white' : 'bg-primary-50 text-ink-900 hover:bg-primary-100'
              } ${wrong ? 'ring-2 ring-red-600' : ''}`}
            >
              <span className={`tabular-nums ${active ? 'text-highlight-400' : 'text-primary-700'}`}>{index + 1}</span>
              <span className={active ? '' : 'hidden sm:inline'}>{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function PresetPicker({ rules, onPick }) {
  return (
    <div className="mb-1 grid grid-cols-2 gap-2 sm:gap-3">
      {PRESETS.map(({ key, label, detail }) => {
        const selected = sameRules(rules, RULES_PRESETS[key]);
        return (
          <button
            key={key}
            type="button"
            aria-pressed={selected}
            onClick={() => onPick(RULES_PRESETS[key])}
            className={`rounded-xl px-3 py-1.5 text-left transition-colors sm:px-4 sm:py-2 ${selected ? 'bg-ink-950 text-white' : 'bg-primary-50 text-ink-900 hover:bg-primary-100'}`}
          >
            <span className="block font-bold sm:text-lg">{label}</span>
            <span className="block text-sm">{detail}</span>
          </button>
        );
      })}
    </div>
  );
}

// One step on screen at a time. A saved tournament can be saved from any step.
export function TournamentForm({ initial, submitLabel, onSubmit }) {
  const [values, setValues] = useState(() => (initial ? { ...initial, rules: { ...ADDED_LATER, ...initial.rules } } : BLANK));
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState(0);
  // Changes each time the form should move the cursor to the first problem.
  const [attempt, setAttempt] = useState(0);
  const { run, busy, error } = useAction(onSubmit);
  const panel = useRef(null);
  const movedAt = useRef(0);
  const finishes = Boolean(initial) || step === LAST;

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
      if (hasError(found, step)) showErrors(found, step);
      else goTo(step + 1);
      return;
    }
    if (Object.keys(found).length > 0) {
      showErrors(found, Math.max(0, STEPS.findIndex((_, index) => hasError(found, index))));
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
      <Card as="form" noValidate onSubmit={submit} className="flex min-w-0 flex-1 flex-col">
        <StepNav step={step} errors={errors} onGo={goTo} />
        <div
          ref={panel}
          tabIndex={-1}
          role="group"
          aria-label={STEPS[step].label}
          className="-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 py-2 outline-none sm:py-4"
        >
          {step === 0 && (
            <div className="space-y-2 sm:space-y-4">
              <TextField label="Tournament name" value={values.name} error={errors.name} onChange={({ target }) => set({ name: target.value })} />
              <TextField label="Ground (optional)" value={values.venue} error={errors.venue} onChange={({ target }) => set({ venue: target.value })} />
              <TextField label="First day (optional)" type="date" value={values.startsOn ?? ''} error={errors.startsOn} onChange={({ target }) => set({ startsOn: target.value || null })} />
            </div>
          )}
          {step === 1 && (
            <>
              <PresetPicker rules={values.rules} onPick={(rules) => set({ rules })} />
              <FormatRules {...rulesProps} />
            </>
          )}
          {step === 2 && <ExtrasRules {...rulesProps} />}
          {step === 3 && (
            <WallZones
              zones={values.rules.wallZones}
              errors={errors}
              onChange={(wallZones) => set({ rules: { ...values.rules, wallZones } })}
            />
          )}
          {step === 4 && (
            <SettingRows label="Points" rows={[points('win', 'Win'), points('shared', 'Tie or abandoned'), points('loss', 'Loss')]} />
          )}
        </div>
        <div className="shrink-0 space-y-2">
          <FormError>{Object.keys(errors).length > 0 ? 'Fix the fields marked in red' : error?.message}</FormError>
          <div className="flex justify-between gap-2">
            <Button variant="secondary" disabled={step === 0} onClick={() => goTo(step - 1)}>
              Back
            </Button>
            <div className="flex gap-2">
              {initial && step < LAST && (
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
      </Card>

      <Card as="aside" className="hidden w-80 shrink-0 flex-col xl:flex">
        <h2 className="text-lg font-extrabold text-ink-950">How you’ll play</h2>
        <p className="mt-1 mb-2 text-sm text-zinc-600">Captains see this before they enter a team.</p>
        <RulesList rules={{ ...values.rules, wallZones: values.rules.wallZones.filter((wall) => wall.label.trim()) }} />
      </Card>
    </div>
  );
}
