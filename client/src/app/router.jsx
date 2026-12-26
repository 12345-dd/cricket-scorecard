import { createBrowserRouter, Navigate } from 'react-router';
import { RequireUser, RequireVisitor, SessionLoaded } from '../features/auth/guards.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';
import { SignupPage } from '../features/auth/SignupPage.jsx';
import { DashboardPage } from '../features/dashboard/DashboardPage.jsx';
import { StatusPage } from '../features/status/StatusPage.jsx';
import { JoinPage } from '../features/teams/JoinPage.jsx';
import { EditTournamentPage } from '../features/tournaments/EditTournamentPage.jsx';
import { NewTournamentPage } from '../features/tournaments/NewTournamentPage.jsx';
import { TournamentPage } from '../features/tournaments/TournamentPage.jsx';
import { AppLayout } from './AppLayout.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  { path: '/status', element: <StatusPage /> },
  { element: <SessionLoaded />, children: [{ path: '/join/:token', element: <JoinPage /> }] },
  {
    element: <RequireVisitor />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/signup', element: <SignupPage /> },
    ],
  },
  {
    element: <RequireUser />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/tournaments/new', element: <NewTournamentPage /> },
          { path: '/tournaments/:tournamentId', element: <TournamentPage /> },
          { path: '/tournaments/:tournamentId/edit', element: <EditTournamentPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
