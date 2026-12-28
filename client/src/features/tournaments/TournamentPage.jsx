import { SlidersHorizontal, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { FORMAT, TEAM_STATUS } from '@cricket/shared';
import { buttonClass, IconButton } from '../../components/Button.jsx';
import { Hero } from '../../components/Hero.jsx';
import { Page } from '../../components/Page.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { placeAndDate } from '../../lib/format.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { StatsTab } from '../stats/StatsTab.jsx';
import { TeamsTab } from '../teams/TeamsTab.jsx';
import { FixturesTab } from '../matches/FixturesTab.jsx';
import { DeleteTournamentDialog } from './DeleteTournamentDialog.jsx';
import { InviteTab } from './InviteTab.jsx';
import { RulesBoard } from './RulesBoard.jsx';
import { TableTab } from './TableTab.jsx';

export function TournamentPage() {
  const { tournamentId } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, error, reload } = useResource(`/tournaments/${tournamentId}`);
  const [isDeleting, setIsDeleting] = useState(false);
  usePageTitle(data?.tournament.name ?? 'Tournament');
  const back = { to: '/tournaments', label: 'Back to your tournaments' };

  if (!data) {
    return (
      <Page title="Tournament" back={back}>
        {error ? <LoadError error={error} onRetry={reload} /> : <Loading />}
      </Page>
    );
  }

  const { tournament, teams, isOrganizer, canDelete, matchCount, champion } = data;
  const tabs = [
    { key: 'fixtures', label: 'Fixtures', count: matchCount },
    { key: 'table', label: tournament.format.type === FORMAT.KNOCKOUT ? 'Bracket' : 'Table' },
    { key: 'stats', label: 'Stats' },
    { key: 'teams', label: 'Teams', count: teams.length },
    isOrganizer && { key: 'invite', label: 'Invite' },
    { key: 'rules', label: 'Rules' },
  ].filter(Boolean);
  const tab = tabs.find(({ key }) => key === params.get('tab'))?.key ?? (matchCount > 0 ? 'fixtures' : 'teams');
  // One team fills a small screen, and has its own back button.
  const teamOpen = tab === 'teams' && teams.some((team) => team.id === params.get('team'));
  const isInside = teamOpen || (tab === 'stats' && Boolean(params.get('board') ?? params.get('player')));

  return (
    <Page title="Tournament" hasHero back={back}>
      <Hero
        title={tournament.name}
        detail={
          champion ? (
            <span className="font-bold text-highlight-400">
              <Trophy size={17} aria-hidden="true" className="mr-1.5 inline-block align-[-0.15em]" />
              Champions: {champion.name}
            </span>
          ) : (
            placeAndDate(tournament)
          )
        }
        aside={
          isOrganizer && (
            <div className="flex shrink-0 gap-2">
              {canDelete && <IconButton icon={Trash2} label="Delete tournament" variant="danger" onClick={() => setIsDeleting(true)} />}
              <Link to="edit" aria-label="Edit details and rules" className={`shrink-0 max-sm:size-11 max-sm:px-0 ${buttonClass('secondary')}`}>
                <SlidersHorizontal size={18} aria-hidden="true" />
                <span className="max-sm:hidden">Edit</span>
              </Link>
            </div>
          )
        }
      >
        <Tabs label="Tournament sections" items={tabs} value={tab} onChange={(key) => setParams({ tab: key }, { replace: true })} className={isInside ? 'short:max-xl:hidden' : ''} />
      </Hero>
      {error && <LoadError error={error} onRetry={reload} />}
      {isDeleting && <DeleteTournamentDialog tournament={tournament} teamCount={teams.length} matchCount={matchCount} onClose={() => setIsDeleting(false)} />}
      {tab === 'teams' && (
        <TeamsTab
          tournament={tournament}
          teams={teams}
          isOrganizer={isOrganizer}
          openId={params.get('team')}
          onOpen={(team, options) => setParams(team ? { tab: 'teams', team } : { tab: 'teams' }, options)}
          onChanged={reload}
        />
      )}
      {tab === 'fixtures' && <FixturesTab tournament={tournament} teams={teams} champion={champion} isOrganizer={isOrganizer} onChanged={reload} />}
      {tab === 'table' && <TableTab tournament={tournament} />}
      {tab === 'stats' && <StatsTab tournament={tournament} params={params} onOpen={(open) => setParams({ tab: 'stats', ...open })} />}
      {tab === 'invite' && <InviteTab data={data} onChanged={reload} />}
      {tab === 'rules' && (
        <RulesBoard tournament={tournament} teamCount={teams.filter(({ status }) => status === TEAM_STATUS.APPROVED).length} />
      )}
    </Page>
  );
}
