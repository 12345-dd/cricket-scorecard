import { createBrowserRouter } from 'react-router';
import { StatusPage } from '../features/status/StatusPage.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export const router = createBrowserRouter([
  { path: '/', element: <StatusPage /> },
  { path: '*', element: <NotFoundPage /> },
]);
