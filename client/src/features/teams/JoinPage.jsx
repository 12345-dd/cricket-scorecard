import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { parseSquad, teamRegistrationSchema } from '@cricket/shared';
import { Button, buttonClass } from '../../components/Button.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { Toggle } from '../../components/Toggle.jsx';
import { request } from '../../lib/api.js';
import { placeAndDate } from '../../lib/format.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { RulesList } from '../tournaments/RulesList.jsx';
import { SquadField } from './SquadField.jsx';
import { TeamFields } from './TeamFields.jsx';
import { useTeamForm } from './useTeamForm.js';

function EntryForm({ token, playersPerSide, onEntered }) {
  const { user } = useAuth();
  const form = useTeamForm({
    schema: teamRegistrationSchema,
    initial: { name: '', shortName: '', players: '', captainPlays: true },
    toPayload: (values) => ({ ...values, players: parseSquad(values.players) }),
    save: async (team) => {
      const { tournamentId } = await request('POST', `/registrations/${token}`, team);
      onEntered({ tournamentId, name: team.name });
    },
  });

  return (
    <form noValidate onSubmit={form.submit} className="mt-6 space-y-5">
      <TeamFields values={form.values} errors={form.errors} onChange={form.change} />
      <Toggle
        label="I’m playing"
        detail={`Adds ${user.name} to the squad`}
        checked={form.values.captainPlays}
        onChange={(captainPlays) => form.change({ captainPlays })}
      />
      <SquadField
        label={form.values.captainPlays ? 'Other players' : 'Players'}
        value={form.values.players}
        error={form.errors.players}
        onChange={(players) => form.change({ players })}
      />
      <p className="text-sm text-ink/75">
        Matches are {playersPerSide} a side. You can add more players later.
      </p>
      <p role="alert" className="font-semibold text-leather empty:hidden">
        {form.formError}
      </p>
      <Button type="submit" disabled={form.busy} className="w-full">
        {form.busy ? 'Entering…' : 'Enter team'}
      </Button>
    </form>
  );
}

function EntrySheet({ token, tournament }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [entered, setEntered] = useState(null);
  const heading = 'font-display text-3xl font-black';

  if (entered) {
    return (
      <div role="status">
        <h2 className={heading}>{entered.name} is entered</h2>
        <p className="mt-3">The organizer will review your team. You can keep changing your squad.</p>
        <Link to={`/tournaments/${entered.tournamentId}`} className={`mt-6 ${buttonClass('board')}`}>
          View your team
        </Link>
      </div>
    );
  }
  if (!tournament.open) {
    return (
      <>
        <h2 className={heading}>Registration is closed</h2>
        <p className="mt-3">Ask the organizer if they can take one more team.</p>
      </>
    );
  }
  if (!user) {
    return (
      <>
        <h2 className={heading}>Enter your team</h2>
        <p className="mt-3">You need an account so you can manage your squad.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/signup" state={{ from: pathname }} className={buttonClass('board')}>
            Create an account
          </Link>
          <Link to="/login" state={{ from: pathname }} className={buttonClass('quiet')}>
            Log in
          </Link>
        </div>
      </>
    );
  }
  return (
    <>
      <h2 className={heading}>Enter your team</h2>
      <EntryForm token={token} playersPerSide={tournament.rules.playersPerSide} onEntered={setEntered} />
    </>
  );
}

export function JoinPage() {
  const { token } = useParams();
  const { data, error, reload } = useResource(`/registrations/${encodeURIComponent(token)}`);
  usePageTitle(data?.tournament.name ?? 'Enter your team');

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-5">
      <header className="border-b-2 border-rail py-5">
        <Link to="/dashboard" className="font-display text-xl font-black">
          Cricket Scorecard
        </Link>
      </header>
      {error && !data && <LoadError error={error} onRetry={error.status === 404 ? undefined : reload} />}
      {!error && !data && <Loading />}
      {data && (
        <main className="grid items-start gap-10 py-10 lg:grid-cols-2 lg:gap-14">
          <div className="min-w-0">
            <h1 className="font-display text-4xl leading-tight font-black tracking-tight break-words sm:text-5xl">
              {data.tournament.name}
            </h1>
            <p className="mt-2 mb-8 text-lg text-chalk">{placeAndDate(data.tournament)}</p>
            <RulesList rules={data.tournament.rules} />
          </div>
          <div className="on-plate rounded-md bg-plate p-5 text-ink sm:p-8">
            <EntrySheet token={token} tournament={data.tournament} />
          </div>
        </main>
      )}
    </div>
  );
}
