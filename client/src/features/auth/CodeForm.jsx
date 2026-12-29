import { useEffect, useRef, useState } from 'react';
import { RESET_CODE } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { FormError } from '../../components/PageState.jsx';

const SPOTS = Array.from({ length: RESET_CODE.length }, (_, index) => index);

const spotClass = ({ filled, current, wrong }) => {
  if (wrong) return 'border-red-500 bg-red-50 text-red-700';
  if (filled) return 'border-primary-600 bg-primary-600 text-white';
  return current ? 'border-primary-600 bg-white ring-4 ring-highlight-400/60' : 'border-primary-200 bg-primary-50/60';
};

// Six digits, shown like the six balls of an over. One real input lies over them, so pasting and phone autofill work.
function CodeInput({ value, onChange, wrong, inputRef }) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative">
      <div aria-hidden="true" className="flex justify-between">
        {SPOTS.map((index) => (
          <span
            key={index}
            className={`grid size-11 place-items-center rounded-full border-2 text-xl font-extrabold tabular-nums transition-colors sm:size-13 sm:text-2xl ${spotClass({
              filled: index < value.length,
              current: focused && index === Math.min(value.length, RESET_CODE.length - 1),
              wrong,
            })}`}
          >
            {value[index]}
          </span>
        ))}
      </div>
      <input
        ref={inputRef}
        name="code"
        aria-label={`${RESET_CODE.length}-digit code`}
        aria-invalid={wrong}
        inputMode="numeric"
        autoComplete="one-time-code"
        value={value}
        onChange={({ target }) => onChange(target.value.replace(/\D/g, '').slice(0, RESET_CODE.length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 size-full cursor-text rounded-full bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
      />
    </div>
  );
}

function useCountdown(seconds) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left === 0) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  return [left, () => setLeft(seconds)];
}

export function CodeForm({ problem, onCheck, onResend }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState(problem);
  const [busy, setBusy] = useState(false);
  const [wait, restartWait] = useCountdown(RESET_CODE.resendSeconds);
  const input = useRef(null);
  useEffect(() => input.current.focus(), []);

  async function run(work) {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
    input.current?.focus();
  }

  const check = (typed) => run(() => onCheck(typed));

  function change(typed) {
    if (busy) return;
    setCode(typed);
    setError('');
    // Nothing left to do after the last digit.
    if (typed.length === RESET_CODE.length && typed !== code) check(typed);
  }

  function submit(event) {
    event.preventDefault();
    if (code.length < RESET_CODE.length) {
      setError(`Enter the ${RESET_CODE.length} digits from the email`);
      input.current.focus();
    } else check(code);
  }

  const resend = () =>
    run(async () => {
      await onResend();
      setCode('');
      restartWait();
    });

  return (
    <form noValidate onSubmit={submit} className="space-y-3 sm:space-y-4">
      <CodeInput value={code} onChange={change} wrong={Boolean(error)} inputRef={input} />
      <FormError>{error}</FormError>
      <Button type="submit" disabled={busy} className="w-full sm:min-h-12">
        {busy ? 'Checking…' : 'Check the code'}
      </Button>
      <p className="text-center text-sm text-zinc-600">
        {wait > 0 ? (
          <span className="inline-block py-3">
            No email? Ask for a new code in <span className="tabular-nums">{wait}</span>s
          </span>
        ) : (
          <button type="button" disabled={busy} onClick={resend} className="py-3 font-bold text-primary-700 underline-offset-4 hover:underline">
            Send a new code
          </button>
        )}
      </p>
    </form>
  );
}
