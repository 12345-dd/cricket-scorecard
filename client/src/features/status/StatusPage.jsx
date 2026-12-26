import { PlateText } from '../../components/PlateText.jsx';
import { useHealth } from './useHealth.js';

const CHECKING = { value: '--', tone: 'plate' };
const UP = { value: 'IN', tone: 'paint' };
const DOWN = { value: 'OUT', tone: 'leather' };

function describe({ phase, health }) {
  if (phase === 'checking') {
    return { api: CHECKING, database: CHECKING, message: 'Checking the server…' };
  }
  if (phase === 'unreachable') {
    return {
      api: DOWN,
      database: CHECKING,
      message: 'The API isn’t responding. Start it with npm run dev.',
    };
  }
  if (health.database === 'connected') {
    return { api: UP, database: UP, message: 'The API and database are both connected.' };
  }
  return {
    api: UP,
    database: DOWN,
    message: 'The API is running but can’t reach MongoDB. Check that MongoDB is started.',
  };
}

function BoardRow({ label, plate }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t-2 border-rail py-5 sm:py-7">
      <dt className="text-xl font-semibold sm:text-3xl">{label}</dt>
      <dd>
        <PlateText {...plate} />
      </dd>
    </div>
  );
}

export function StatusPage() {
  const { api, database, message } = describe(useHealth());

  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col justify-center px-5 py-10">
      <h1 className="font-display text-5xl leading-tight font-black tracking-tight sm:text-7xl">
        Cricket Scorecard
      </h1>
      <p role="status" className="mt-4 mb-10 max-w-prose text-lg text-chalk">
        {message}
      </p>
      <dl className="border-b-2 border-rail">
        <BoardRow label="API" plate={api} />
        <BoardRow label="Database" plate={database} />
      </dl>
    </main>
  );
}
