import { Link } from 'react-router';
import { PlateText } from '../components/PlateText.jsx';

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col items-start justify-center gap-6 px-5">
      <PlateText value="404" />
      <h1 className="font-display text-3xl font-black">This page doesn’t exist</h1>
      <Link to="/" className="font-semibold text-paint underline underline-offset-4">
        Back to the scoreboard
      </Link>
    </main>
  );
}
