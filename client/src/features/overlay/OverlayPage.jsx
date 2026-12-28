import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { MATCH_STATUS } from '@cricket/shared';
import { Stadium } from '../../components/Stadium.jsx';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useLiveMatch } from '../live/useLiveMatch.js';
import { buildScorecard } from '../matches/scorecard.js';
import { Moment } from './Moment.jsx';
import { Strap } from './Strap.jsx';
import { useMoments } from './useMoments.js';
import './overlay.css';

// It is drawn for a screen this wide, then scaled to the one it is on.
const DESIGN_WIDTH = 1920;

function useWindowScale() {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const measure = () => setWidth(window.innerWidth);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  return width / DESIGN_WIDTH;
}

// Stands in for the video. Never shown in OBS.
function Preview() {
  return (
    <div className="inside on-primary absolute inset-0 isolate bg-panel text-white">
      <Stadium className="size-full opacity-70" />
      <div className="px-4 pt-6 text-center sm:pt-10">
        <h1 className="font-display text-2xl font-black sm:text-4xl">Overlay preview</h1>
        <p className="mt-2 text-zinc-200">In OBS you see your video here.</p>
      </div>
    </div>
  );
}

// The score for a live stream, as a browser source in OBS. Everything around it is see-through.
export function OverlayPage() {
  const { matchId } = useParams();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const isPreview = params.has('preview');
  const { match, log, error } = useLiveMatch(matchId, `/live/${encodeURIComponent(matchId)}/overlay?token=${encodeURIComponent(token)}`);
  const scale = useWindowScale();
  usePageTitle('Stream overlay');

  useLayoutEffect(() => {
    document.documentElement.classList.add('see-through');
    return () => document.documentElement.classList.remove('see-through');
  }, []);

  // Between the toss and the first batters there is no score to show.
  const parts = useMemo(() => (match?.toss && match.score.length > 0 && match.status !== MATCH_STATUS.TOSS ? buildScorecard(match, log) : null), [match, log]);
  const innings = parts?.at(-1).findLast(({ started }) => started) ?? null;
  const moment = useMoments(match, parts);

  // A problem is only explained while setting up, never in the middle of a stream.
  const hasShown = useRef(false);
  useEffect(() => {
    if (match) hasShown.current = true;
  }, [match]);
  if (!match) {
    if (!error || hasShown.current) return null;
    return <p className="m-6 w-fit max-w-lg rounded-2xl bg-ink-950 px-6 py-4 text-lg font-bold text-white">{error.message}</p>;
  }

  // Drawn again when these change, so the wings slide out for each new part of the match.
  const chapter = match.result ? 'result' : innings ? `${innings.side}-${innings.superOver}-${innings.batters.length > 0}` : 'before';
  return (
    <main className="relative h-dvh overflow-hidden">
      {isPreview && <Preview />}
      <div className="absolute bottom-0 left-0 origin-bottom-left text-white" style={{ width: DESIGN_WIDTH, transform: `scale(${scale})` }}>
        <div className="absolute inset-x-[90px] bottom-[54px]">
          <Strap key={chapter} match={match} innings={innings} />
          {moment && <Moment key={moment.key} moment={moment} match={match} />}
        </div>
      </div>
    </main>
  );
}
