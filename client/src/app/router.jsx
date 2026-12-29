import { createBrowserRouter } from 'react-router';
import { AccountPage } from '../features/account/AccountPage.jsx';
import { RequireUser, RequireVisitor, SessionLoaded, VisitorsHome } from '../features/auth/guards.jsx';
import { ForgotPasswordPage } from '../features/auth/ForgotPasswordPage.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage.jsx';
import { SignupPage } from '../features/auth/SignupPage.jsx';
import { DashboardPage } from '../features/dashboard/DashboardPage.jsx';
import { CareerPage } from '../features/stats/CareerPage.jsx';
import { StatusPage } from '../features/status/StatusPage.jsx';
import { PlayerInvitePage } from '../features/stats/PlayerInvitePage.jsx';
import { JoinPage } from '../features/teams/JoinPage.jsx';
import { MatchPage } from '../features/matches/MatchPage.jsx';
import { ScorerInvitePage } from '../features/matches/ScorerInvitePage.jsx';
import { ScoringPage } from '../features/scoring/ScoringPage.jsx';
import { EditTournamentPage } from '../features/tournaments/EditTournamentPage.jsx';
import { NewTournamentPage } from '../features/tournaments/NewTournamentPage.jsx';
import { TournamentListPage } from '../features/tournaments/TournamentListPage.jsx';
import { TournamentPage } from '../features/tournaments/TournamentPage.jsx';
import { AppLayout } from './layout/AppLayout.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export const router = createBrowserRouter([
  {
    element: <VisitorsHome />,
    children: [{ path: '/', lazy: async () => ({ Component: (await import('../features/demo/LandingPage.jsx')).LandingPage }), HydrateFallback: () => null }],
  },
  { path: '/status', element: <StatusPage /> },
  // Loaded only when opened, as it brings the charts with it.
  { path: '/live/:matchId', lazy: async () => ({ Component: (await import('../features/live/LivePage.jsx')).LivePage }), HydrateFallback: () => null },
  // The score on its own, for OBS.
  { path: '/overlay/:matchId', lazy: async () => ({ Component: (await import('../features/overlay/OverlayPage.jsx')).OverlayPage }), HydrateFallback: () => null },
  {
    element: <SessionLoaded />,
    children: [
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/join/:token', element: <JoinPage /> },
      { path: '/player/:token', element: <PlayerInvitePage /> },
      { path: '/score/:token', element: <ScorerInvitePage /> },
    ],
  },
  {
    element: <RequireVisitor />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/signup', element: <SignupPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
    ],
  },
  {
    element: <RequireUser />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/career', element: <CareerPage /> },
          { path: '/account', element: <AccountPage /> },
          { path: '/tournaments', element: <TournamentListPage /> },
          { path: '/tournaments/new', element: <NewTournamentPage /> },
          { path: '/tournaments/:tournamentId', element: <TournamentPage /> },
          { path: '/tournaments/:tournamentId/matches/:matchId', element: <MatchPage /> },
          { path: '/tournaments/:tournamentId/matches/:matchId/score', element: <ScoringPage /> },
          { path: '/tournaments/:tournamentId/edit', element: <EditTournamentPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
