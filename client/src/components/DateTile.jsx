import { dayAndMonth } from '../lib/format.js';

// A day, like a page of a tear-off calendar. The icon stands in when there is none.
export function DateTile({ date, icon: Icon }) {
  if (!date) {
    return (
      <span className="grid size-13 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600">
        <Icon size={22} aria-hidden="true" />
      </span>
    );
  }
  const { day, month } = dayAndMonth(date);
  return (
    <span className="flex size-13 shrink-0 flex-col items-center overflow-hidden rounded-xl bg-primary-50 text-ink-950">
      <span className="w-full bg-primary-600 py-0.5 text-center text-xs leading-tight font-bold text-white">{month}</span>
      <span className="my-auto text-xl leading-none font-extrabold tabular-nums">{day}</span>
    </span>
  );
}
