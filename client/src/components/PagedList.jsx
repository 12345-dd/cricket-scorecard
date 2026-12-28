import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { pageLayout } from '../lib/pageLayout.js';
import { useElementSize } from '../lib/useElementSize.js';

const remSize = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

// Shows as many items as fit in the space it is given, and turns pages instead of scrolling.
// row and column are the item's height and smallest width, in rem. maxRow lets rows grow to fill the space.
// cards: the items are cards, so they sit closer together than rows of text.
// action: a button shown beside the page buttons.
// reveal: { index } turns to the page with that item. Pass a new object each time.
export function PagedList({ label, items, row, maxRow, column, cards = false, action, reveal, renderItem }) {
  const [ref, size] = useElementSize();
  // The first item on screen, so resizing keeps the same items in view.
  const [first, setFirst] = useState(0);

  useEffect(() => {
    if (reveal) setFirst(reveal.index);
  }, [reveal]);

  const rem = remSize();
  const layout = size && pageLayout({ count: items.length, width: size.width / rem, height: size.height / rem, row, maxRow, column, hasFooter: Boolean(action) });
  const page = layout ? Math.min(layout.pages - 1, Math.floor(first / layout.perPage)) : 0;
  const start = layout ? page * layout.perPage : 0;
  const end = layout ? Math.min(items.length, start + layout.perPage) : 0;
  const button = 'grid size-11 place-items-center rounded-control bg-primary-100 text-primary-700 hover:bg-primary-200 disabled:opacity-35';

  return (
    <div ref={ref} className="flex min-h-28 flex-1 flex-col">
      {layout && (
        <>
          <ul
            aria-label={label}
            className={`grid shrink-0 ${cards ? 'gap-x-4' : 'gap-x-8'}`}
            style={{ gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`, gridAutoRows: `${layout.rowHeight}rem` }}
          >
            {items.slice(start, end).map((item, index) => renderItem(item, start + index))}
          </ul>
          {(layout.pages > 1 || action) && (
            <div className="mt-auto flex shrink-0 items-center gap-2 pt-2">
              {layout.pages > 1 && (
                <div className="flex flex-1 items-center justify-between gap-2">
                  <button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => setFirst(start - layout.perPage)} className={button}>
                    <ChevronLeft size={20} aria-hidden="true" />
                  </button>
                  <p role="status" className="text-sm font-semibold whitespace-nowrap text-zinc-600 tabular-nums in-[.on-primary]:text-white">
                    {start + 1}–{end} of {items.length}
                  </p>
                  <button type="button" aria-label="Next page" disabled={page === layout.pages - 1} onClick={() => setFirst(end)} className={button}>
                    <ChevronRight size={20} aria-hidden="true" />
                  </button>
                </div>
              )}
              {action}
            </div>
          )}
        </>
      )}
    </div>
  );
}
