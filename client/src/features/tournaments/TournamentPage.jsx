import { Link, useParams } from 'react-router';
import { TEAM_STATUS } from '@cricket/shared';
import { buttonClass } from '../../components/Button.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { placeAndDate } from '../../lib/format.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { AddTeamForm } from '../teams/AddTeamForm.jsx';
import { TeamCard } from '../teams/TeamCard.jsx';
import { InvitePanel } from './InvitePanel.jsx';
import { RulesList } from './RulesList.jsx';

// Teams that need a decision come first.
const ORDER = [TEAM_STATUS.PENDING, TEAM_STATUS.APPROVED, TEAM_STATUS.REJECTED];

export function TournamentPage() {
  const { tournamentId } = useParams();
  const { data, error, reload } = useResource(`/tournaments/${tournamentId}`);
  usePageTitle(data?.tournament.name ?? 'Tournament');

  if (error && !data) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const { tournament, isOrganizer, registration } = data;
  const teams = data.teams.toSorted((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));

  return (
    <main className="pt-10 pb-16">
      <h1 className="font-display text-4xl leading-tight font-black tracking-tight break-words sm:text-6xl">
        {tournament.name}
      </h1>
      <p className="mt-2 text-lg text-chalk">{placeAndDate(tournament)}</p>
      {error && <LoadError error={error} onRetry={reload} />}

      <div className="mt-10 grid items-start gap-12 lg:grid-cols-[1.7fr_1fr]">
        <section aria-labelledby="teams" className="min-w-0">
          <h2 id="teams" className="font-display text-3xl font-black">
            Teams
          </h2>
          <ul className="mt-4 border-b-2 border-rail">
            {teams.map((team) => (
              <TeamCard
                key={team.id}
                team={team}
                tournamentId={tournament.id}
                playersPerSide={tournament.rules.playersPerSide}
                isOrganizer={isOrganizer}
                onChanged={reload}
              />
            ))}
            {teams.length === 0 && (
              <li className="border-t-2 border-rail py-6 text-chalk">
                No teams yet. Share the invite link with captains, or add a team yourself.
              </li>
            )}
          </ul>
          {isOrganizer && (
            <div className="mt-6">
              <AddTeamForm tournamentId={tournament.id} onChanged={reload} />
            </div>
          )}
        </section>

        <div className="space-y-10">
          {isOrganizer && <InvitePanel tournament={tournament} registration={registration} onChanged={reload} />}
          <section aria-labelledby="rules">
            <h2 id="rules" className="mb-4 font-display text-2xl font-black">
              Rules
            </h2>
            <RulesList rules={tournament.rules} />
            {isOrganizer && (
              <Link to="edit" className={`mt-5 ${buttonClass('outline')}`}>
                Edit details and rules
              </Link>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
