import { PlateText, splitCharacters } from '../../components/PlateText.jsx';

const HOOKS = 8;

const toRow = (word) => splitCharacters(word.toUpperCase()).slice(0, HOOKS);

// Every row has the same number of hooks. Unused ones stay empty, as on a real scoreboard.
function BoardRow({ word, tone }) {
  const characters = toRow(word);
  const row = [...characters, ...Array(HOOKS - characters.length).fill(' ')].join('');
  return <PlateText value={row} tone={tone} size="md" />;
}

export function AuthLayout({ rows, title, intro, children }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div aria-hidden="true" className="flex flex-col items-center justify-center gap-3 px-5 py-8 sm:gap-4 lg:py-10">
        {rows.map((row) => (
          <BoardRow key={row.id} word={row.word} tone={row.tone} />
        ))}
      </div>
      <div className="on-plate flex flex-col justify-center bg-plate px-5 py-10 text-ink sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <p className="text-sm font-bold">Cricket Scorecard</p>
          <h1 className="mt-3 font-display text-4xl leading-tight font-black tracking-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mt-3 text-ink/75">{intro}</p>
          {children}
        </div>
      </div>
    </main>
  );
}
