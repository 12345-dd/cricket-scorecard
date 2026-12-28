import { Check } from 'lucide-react';
import { RULES_PRESETS } from '@cricket/shared';

// The turf from above: a netted box, or a round ground.
const BoxGround = () => (
  <>
    <rect x="4" y="10" width="112" height="52" rx="4" className="fill-current opacity-15" />
    <path d="M4 23h112M4 36h112M4 49h112M20 10v52M36 10v52M84 10v52M100 10v52" className="opacity-30" strokeWidth="1" />
    <rect x="4" y="10" width="112" height="52" rx="4" strokeWidth="2.500" />
  </>
);
const RoundGround = () => (
  <>
    <ellipse cx="60" cy="36" rx="56" ry="32" className="fill-current opacity-15" />
    <ellipse cx="60" cy="36" rx="56" ry="32" strokeWidth="2.500" />
    <ellipse cx="60" cy="36" rx="35" ry="19" strokeWidth="1.500" strokeDasharray="4 4" className="opacity-60" />
  </>
);

const PRESETS = [
  { key: 'BOX_CRICKET', label: 'Box cricket', detail: '8 a side, 6 overs', Ground: BoxGround },
  { key: 'ICC_T20', label: 'Standard T20', detail: '11 a side, 20 overs', Ground: RoundGround },
];

const sameRules = (rules, preset) => Object.keys(preset).every((key) => JSON.stringify(rules[key]) === JSON.stringify(preset[key]));

// A starting point for the rules. Neither is marked once the rules have been changed.
export function PresetPicker({ rules, onPick }) {
  return (
    <fieldset className="flex min-h-0 flex-1 flex-col sm:max-h-96">
      <legend className="mb-1 block text-sm font-semibold text-zinc-700">Kind of cricket</legend>
      <div className="grid min-h-24 flex-1 grid-cols-2 gap-2 sm:gap-4">
        {PRESETS.map(({ key, label, detail, Ground }) => {
          const selected = sameRules(rules, RULES_PRESETS[key]);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              onClick={() => onPick(RULES_PRESETS[key])}
              className={`relative flex min-h-0 min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl p-2 text-center leading-tight transition-colors short:gap-1 ${
                selected ? 'bg-panel text-white shadow-lg shadow-ink-950/20' : 'bg-primary-50 text-ink-900 ring-1 ring-primary-200 ring-inset hover:bg-primary-100'
              }`}
            >
              {selected && (
                <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-highlight-400 text-ink-950">
                  <Check size={16} strokeWidth={3} aria-hidden="true" />
                </span>
              )}
              <svg viewBox="0 0 120 72" aria-hidden="true" fill="none" stroke="currentColor" className={`max-h-44 min-h-0 w-full flex-1 ${selected ? 'text-highlight-400' : 'text-primary-600'}`}>
                <Ground />
                <rect x="46" y="31" width="28" height="10" rx="1" className="fill-current" stroke="none" />
              </svg>
              <span className="shrink-0">
                <span className="block font-extrabold sm:text-lg">{label}</span>
                <span className="block text-sm">{detail}</span>
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
