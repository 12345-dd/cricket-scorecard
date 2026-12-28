import { useState } from 'react';
import { Tabs } from '../../components/Tabs.jsx';
import { SideCard } from './SideCard.jsx';

// The players of both teams, until play starts. Large screens show both. Small screens use tabs.
export function Sides({ match }) {
  const [side, setSide] = useState('home');
  const shownOn = (key) => (side === key ? 'flex' : 'hidden lg:flex');

  return (
    <>
      <Tabs
        label="Team"
        tone="surface"
        items={[
          { key: 'home', label: match.home.shortName },
          { key: 'away', label: match.away.shortName },
        ]}
        value={side}
        onChange={setSide}
        className="lg:hidden"
      />
      <div className="flex min-h-0 flex-1 gap-4">
        <SideCard match={match} side="home" className={shownOn('home')} />
        <SideCard match={match} side="away" className={shownOn('away')} />
      </div>
    </>
  );
}
