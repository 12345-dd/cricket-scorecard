import { useEffect, useState } from 'react';
import { PagedList } from './PagedList.jsx';

// Settings as rows of one height, in two columns when there is width, turning pages when the screen is too short for them all.
// rows: [{ key, error, content }]
export function SettingRows({ label, rows }) {
  const firstError = rows.findIndex((row) => row.error);
  const [reveal, setReveal] = useState(null);

  useEffect(() => {
    if (firstError >= 0) setReveal({ index: firstError });
  }, [firstError]);

  return (
    <PagedList
      label={label}
      items={rows}
      row={3.5}
      column={20}
      reveal={reveal}
      renderItem={(row) => (
        <li key={row.key} className="border-b border-zinc-200">
          {row.content}
        </li>
      )}
    />
  );
}
