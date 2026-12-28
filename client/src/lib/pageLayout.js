const COLUMN_GAP = 2;
const FOOTER = 3.5;

// How many rows and columns fit. All sizes are in rem, so larger text gives fewer rows.
// maxRow: rows may grow to this height to fill the space.
export function pageLayout({ count, width, height, row, maxRow = row, column, hasFooter = false }) {
  const columns = column ? Math.max(1, Math.floor((width + COLUMN_GAP) / (column + COLUMN_GAP))) : 1;
  const fitting = (space) => Math.max(1, Math.floor(space / row)) * columns;

  // The page buttons, or a footer that is always there, take some of the space.
  const space = hasFooter ? height - FOOTER : height;
  const grown = (room, rows) => Math.max(row, Math.min(maxRow, room / Math.max(1, rows)));
  const all = fitting(space);
  if (count <= all) return { columns, perPage: all, pages: 1, rowHeight: grown(space, Math.ceil(count / columns)) };
  const perPage = fitting(height - FOOTER);
  return { columns, perPage, pages: Math.ceil(count / perPage), rowHeight: grown(height - FOOTER, perPage / columns) };
}
