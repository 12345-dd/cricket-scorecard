import { createBrowserRouter, Navigate } from 'react-router';
import { RequireUser, RequireVisitor } from '../features/auth/guards.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';
import { SignupPage } from '../features/auth/SignupPage.jsx';
import { DashboardPage } from '../features/dashboard/DashboardPage.jsx';
import { StatusPage } from '../features/status/StatusPage.jsx';
import { AppLayout } from './AppLayout.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  { path: '/status', element: <StatusPage /> },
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
      { element: <AppLayout />, children: [{ path: '/dashboard', element: <DashboardPage /> }] },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
