const COLUMN_GAP = 2;
const FOOTER = 3.5;

// How many rows and columns fit. All sizes are in rem, so larger text gives fewer rows.
export function pageLayout({ count, width, height, row, column, hasFooter = false }) {
  const columns = column ? Math.max(1, Math.floor((width + COLUMN_GAP) / (column + COLUMN_GAP))) : 1;
  const fitting = (space) => Math.max(1, Math.floor(space / row)) * columns;

  // The page buttons, or a footer that is always there, take some of the space.
  const all = fitting(hasFooter ? height - FOOTER : height);
  if (count <= all) return { columns, perPage: all, pages: 1 };
  const perPage = fitting(height - FOOTER);
  return { columns, perPage, pages: Math.ceil(count / perPage) };
}
