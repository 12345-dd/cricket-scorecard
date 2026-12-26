import { Link } from 'react-router';
import { buttonClass } from '../components/Button.jsx';
import { PlateText } from '../components/PlateText.jsx';

export function NotFoundPage() {
  return (
    <main className="inside on-primary flex h-dvh flex-col items-center justify-center gap-6 px-5 bg-panel text-center text-white">
      <PlateText value="404" tone="highlight" />
      <h1 className="font-display text-3xl font-black">This page doesn’t exist</h1>
      <Link to="/" className={buttonClass('secondary')}>
        Back to home
      </Link>
    </main>
  );
}
