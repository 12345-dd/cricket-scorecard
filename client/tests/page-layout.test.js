import { describe, expect, it } from 'vitest';
import { pageLayout } from '../src/lib/pageLayout.js';

describe('pageLayout', () => {
  const space = { width: 60, height: 20, row: 4 };

  it('uses the full height when everything fits', () => {
    expect(pageLayout({ ...space, count: 5 })).toEqual({ columns: 1, perPage: 5, pages: 1, rowHeight: 4 });
  });

  it('leaves room for the page buttons when it does not', () => {
    expect(pageLayout({ ...space, count: 6 })).toEqual({ columns: 1, perPage: 4, pages: 2, rowHeight: 4 });
  });

  it('adds columns when there is width, counting the gap between them', () => {
    expect(pageLayout({ ...space, column: 29, count: 10 }).columns).toBe(2);
    expect(pageLayout({ ...space, column: 30, count: 10 }).columns).toBe(1);
  });

  it('keeps room for a footer even on one page', () => {
    expect(pageLayout({ ...space, count: 5, hasFooter: true })).toMatchObject({ perPage: 4, pages: 2 });
  });

  it('always shows at least one item', () => {
    expect(pageLayout({ ...space, height: 1, count: 3 })).toEqual({ columns: 1, perPage: 1, pages: 3, rowHeight: 4 });
  });

  it('grows rows to fill the space, up to their limit', () => {
    const heightOf = (count) => pageLayout({ ...space, maxRow: 7, count }).rowHeight;
    expect([heightOf(1), heightOf(4)]).toEqual([7, 5]);
    expect(heightOf(6)).toBeCloseTo(16.5 / 4);
  });
});
