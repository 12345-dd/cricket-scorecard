import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { teamRegistrationSchema } from '@cricket/shared';
import { Button, buttonClass } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { Hero } from '../../components/Hero.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { PublicPage } from '../../components/PublicPage.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { request } from '../../lib/api.js';
import { placeAndDate } from '../../lib/format.js';
import { useForm } from '../../lib/useForm.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { SignInLinks } from '../auth/SignInLinks.jsx';
import { formatLines } from '@cricket/shared';
import { RulesList } from '../tournaments/RulesList.jsx';
import { PlayingSwitch } from './PlayingSwitch.jsx';
import { SquadRows } from './SquadRows.jsx';
import { emptyRows, findMe, toPlayers, withMe } from './squadRows.js';
import { TeamFields } from './TeamFields.jsx';

const HEADING = 'text-lg font-extrabold text-ink-950';
const TABS = [
  { key: 'enter', label: 'Enter team' },
  { key: 'rules', label: 'How you’ll play' },
];

function EntryForm({ token, playersPerSide, onEntered }) {
  const { user } = useAuth();
  const form = useForm({
    schema: teamRegistrationSchema,
    initial: () => ({ name: '', shortName: '', players: withMe(emptyRows(playersPerSide), user.name, { leads: true }) }),
    toPayload: ({ players, ...details }) => {
      const me = findMe(players);
      return { ...details, players: toPlayers(players), captainPlays: Boolean(me), captainRole: me?.role ?? null };
    },
    save: async (team) => {
      const { tournamentId } = await request('POST', `/registrations/${token}`, team);
      onEntered({ tournamentId, name: team.name });
    },
  });

  const { players } = form.values;
  const change = (changed) => form.change({ players: changed });

  return (
    <form noValidate onSubmit={form.submit} className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-4 short:gap-2">
      <TeamFields values={form.values} errors={form.errors} onChange={form.change} />
      <SquadRows
        rows={players}
        wanted={playersPerSide}
        extra={<PlayingSwitch rows={players} leads onChange={change} />}
        error={form.errors.players} onChange={change}
      />
      <FormError>{form.formError}</FormError>
      <Button type="submit" disabled={form.busy}>
        {form.busy ? 'Entering…' : 'Enter team'}
      </Button>
    </form>
  );
}

function EntrySheet({ token, tournament }) {
  const { user } = useAuth();
  const [entered, setEntered] = useState(null);

  if (entered) {
    return (
      <div role="status">
        <h2 className={HEADING}>{entered.name} is entered</h2>
        <p className="mt-2">The organizer will review your team. You can keep changing your squad.</p>
        <Link to={`/tournaments/${entered.tournamentId}`} className={`mt-5 ${buttonClass()}`}>
          View your team
        </Link>
      </div>
    );
  }
  if (!tournament.open) {
    return (
      <div>
        <h2 className={HEADING}>Registration is closed</h2>
        <p className="mt-2">Ask the organizer if they can take one more team.</p>
      </div>
    );
  }
  if (!user) {
    return (
      <div>
        <h2 className={HEADING}>Enter your team</h2>
        <p className="mt-2">You need an account so you can manage your squad.</p>
        <SignInLinks />
      </div>
    );
  }
  return <EntryForm token={token} playersPerSide={tournament.rules.playersPerSide} onEntered={setEntered} />;
}

function JoinSheet({ token, tournament }) {
  const [tab, setTab] = useState('enter');
  const shownOn = (key) => (tab === key ? 'flex' : 'hidden');

  return (
    <>
      <Hero title={tournament.name} detail={placeAndDate(tournament)}>
        <Tabs label="Entry sections" items={TABS} value={tab} onChange={setTab} />
      </Hero>
      {/* Both stay on the page, so reading the rules does not lose what was typed. */}
      <Card className={`min-h-0 min-w-0 flex-1 flex-col ${shownOn('enter')}`}>
        <EntrySheet token={token} tournament={tournament} />
      </Card>
      <Card className={`min-h-0 min-w-0 flex-1 flex-col overflow-y-auto ${shownOn('rules')}`}>
        <div className={`grid min-h-0 flex-1 gap-6 ${tournament.format ? 'lg:grid-cols-2' : ''}`}>
          <div className="flex min-h-0 flex-col">
            <h2 className="mb-1 text-base font-extrabold text-ink-950">How you’ll play</h2>
            <RulesList rules={tournament.rules} />
          </div>
          {tournament.format && (
            <div className="flex min-h-0 flex-col border-t border-zinc-100 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <h2 className="mb-1 text-base font-extrabold text-ink-950">How the title is won</h2>
              <RulesList row={4.25} lines={formatLines(tournament.format, Math.max(2, tournament.format.teams ?? 2))} />
            </div>
          )}
        </div>
      </Card>
    </>
  );
}

export function JoinPage() {
  const { token } = useParams();
  const { data, error, reload } = useResource(`/registrations/${encodeURIComponent(token)}`);
  usePageTitle(data?.tournament.name ?? 'Enter your team');

  return (
    <PublicPage>
      {error && !data && <LoadError error={error} onRetry={error.status === 404 ? undefined : reload} />}
      {!error && !data && <Loading />}
      {data && <JoinSheet token={token} tournament={data.tournament} />}
    </PublicPage>
  );
}
