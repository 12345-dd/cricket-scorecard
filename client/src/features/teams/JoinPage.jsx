import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { parseSquad, teamRegistrationSchema } from '@cricket/shared';
import { Button, buttonClass } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { Hero } from '../../components/Hero.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { PublicPage } from '../../components/PublicPage.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { Toggle } from '../../components/Toggle.jsx';
import { request } from '../../lib/api.js';
import { placeAndDate } from '../../lib/format.js';
import { useForm } from '../../lib/useForm.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { SignInLinks } from '../auth/SignInLinks.jsx';
import { RulesList } from '../tournaments/RulesList.jsx';
import { SquadField } from './SquadField.jsx';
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
    initial: { name: '', shortName: '', players: '', captainPlays: true },
    toPayload: (values) => ({ ...values, players: parseSquad(values.players) }),
    save: async (team) => {
      const { tournamentId } = await request('POST', `/registrations/${token}`, team);
      onEntered({ tournamentId, name: team.name });
    },
  });

  return (
    <form noValidate onSubmit={form.submit} className="flex flex-1 flex-col gap-2 sm:gap-4">
      <TeamFields values={form.values} errors={form.errors} onChange={form.change} />
      <div className="h-13 shrink-0 border-b border-slate-200">
        <Toggle
        label="I’m playing"
        detail={`Adds ${user.name} to the squad`}
        checked={form.values.captainPlays}
        onChange={(captainPlays) => form.change({ captainPlays })}
        />
      </div>
      <SquadField
        label={`${form.values.captainPlays ? 'Other players' : 'Players'} (${playersPerSide} a side, add more later)`}
        value={form.values.players}
        error={form.errors.players}
        onChange={(players) => form.change({ players })}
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

// Large screens show the form and the rules side by side. Small screens use tabs.
function JoinSheet({ token, tournament }) {
  const [tab, setTab] = useState('enter');
  const shownOn = (key) => (tab === key ? 'flex' : 'hidden lg:flex');

  return (
    <>
      <Hero title={tournament.name} detail={placeAndDate(tournament)}>
        <Tabs label="Entry sections" items={TABS} value={tab} onChange={setTab} className="lg:hidden" />
      </Hero>
      <div className="flex min-h-0 flex-1 gap-5">
        <Card className={`min-w-0 flex-1 flex-col ${shownOn('enter')}`}>
          <EntrySheet token={token} tournament={tournament} />
        </Card>
        <Card className={`min-w-0 flex-1 flex-col lg:max-w-sm ${shownOn('rules')}`}>
          <h2 className={`mb-1 max-lg:hidden ${HEADING}`}>How you’ll play</h2>
          <RulesList rules={tournament.rules} />
        </Card>
      </div>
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
