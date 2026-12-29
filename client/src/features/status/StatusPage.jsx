import { APP_NAME } from '@cricket/shared';
import { PlateText } from '../../components/PlateText.jsx';
import { useHealth } from './useHealth.js';

const CHECKING = { value: '--', tone: 'light' };
const UP = { value: 'IN', tone: 'highlight' };
const DOWN = { value: 'OUT', tone: 'red' };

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
    <div className="flex items-center justify-between gap-4 border-t border-white/25 py-5 sm:py-7">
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
    <main className="inside h-dvh overflow-y-auto bg-panel text-white">
      <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-center px-5">
      <h1 className="font-display text-4xl leading-tight font-black tracking-tight sm:text-7xl">
        {APP_NAME}
      </h1>
      <p role="status" className="mt-4 mb-8 max-w-prose text-lg">
        {message}
      </p>
      <dl className="border-b border-white/25">
        <BoardRow label="API" plate={api} />
        <BoardRow label="Database" plate={database} />
      </dl>
      </div>
    </main>
  );
}
