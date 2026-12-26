import { useRef, useState } from 'react';
import { DEFAULT_POINTS, fieldErrors, RULES_PRESETS, tournamentSchema } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { PlateStepper } from '../../components/PlateStepper.jsx';
import { TextField } from '../../components/TextField.jsx';
import { useAction } from '../../lib/useAction.js';
import { RulesFields } from './RulesFields.jsx';
import { RulesList } from './RulesList.jsx';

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

const sameRules = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function SheetHeading({ children }) {
  return <h2 className="font-display text-2xl font-black">{children}</h2>;
}

export function TournamentForm({ initial = BLANK, submitLabel, onSubmit }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const { run, busy, error } = useAction(onSubmit);
  const formRef = useRef(null);

  function set(change) {
    const next = { ...values, ...change };
    setValues(next);
    // Once problems are showing, each one clears as soon as it is fixed.
    if (Object.keys(errors).length > 0) {
      const result = tournamentSchema.safeParse(next);
      setErrors(result.success ? {} : fieldErrors(result.error));
    }
  }

  function showErrors(found) {
    setErrors(found);
    // Wait for the messages to appear, then go to the first one.
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid=true]')?.focus());
  }

  async function submit(event) {
    event.preventDefault();
    const result = tournamentSchema.safeParse(values);
    if (!result.success) return showErrors(fieldErrors(result.error));
    setErrors({});
    await run(result.data);
  }

  const points = (key, label) => (
    <PlateStepper
      label={label}
      max={10}
      value={values.points[key]}
      onChange={(value) => set({ points: { ...values.points, [key]: value } })}
      error={errors[`points.${key}`]}
    />
  );

  return (
    <div className="mt-8 grid items-start gap-10 pb-16 lg:grid-cols-[1.4fr_1fr]">
      <form ref={formRef} noValidate onSubmit={submit} className="on-plate space-y-10 rounded-md bg-plate p-5 text-ink sm:p-8">
        <section className="space-y-5">
          <SheetHeading>Details</SheetHeading>
          <TextField label="Tournament name" value={values.name} error={errors.name} onChange={({ target }) => set({ name: target.value })} />
          <TextField label="Ground (optional)" value={values.venue} error={errors.venue} onChange={({ target }) => set({ venue: target.value })} />
          <TextField label="First day (optional)" type="date" value={values.startsOn ?? ''} error={errors.startsOn} onChange={({ target }) => set({ startsOn: target.value || null })} />
        </section>

        <section>
          <SheetHeading>Rules</SheetHeading>
          <p className="mt-1 text-ink/75">Start from a set, then change anything.</p>
          <div className="mt-4 mb-3 grid gap-3 sm:grid-cols-2">
            {PRESETS.map(({ key, label, detail }) => {
              const selected = sameRules(values.rules, RULES_PRESETS[key]);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => set({ rules: RULES_PRESETS[key] })}
                  className={`rounded-md border-2 p-4 text-left ${selected ? 'border-board bg-board text-plate' : 'border-ink/25 hover:border-ink/50'}`}
                >
                  <span className="block text-lg font-bold">{label}</span>
                  <span className="text-sm">{detail}</span>
                </button>
              );
            })}
          </div>
          <RulesFields rules={values.rules} errors={errors} onChange={(rules) => set({ rules })} />
        </section>

        <section>
          <SheetHeading>Points</SheetHeading>
          <div className="mt-2">
            {points('win', 'Win')}
            {points('shared', 'Tie or abandoned')}
            {points('loss', 'Loss')}
          </div>
        </section>

        <div>
          <p role="alert" className="mb-3 font-semibold text-leather empty:hidden">
            {Object.keys(errors).length > 0 ? 'Fix the fields marked in red' : error?.message}
          </p>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Saving…' : submitLabel}
          </Button>
        </div>
      </form>

      <aside className="order-first lg:sticky lg:top-6 lg:order-none">
        <h2 className="font-display text-2xl font-black">How you’ll play</h2>
        <p className="mt-1 mb-4 text-chalk">Captains see this before they enter a team.</p>
        <RulesList rules={values.rules} />
      </aside>
    </div>
  );
}
