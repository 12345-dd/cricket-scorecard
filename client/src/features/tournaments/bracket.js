// Where each match goes on the drawing: { x: its round, counting from 0, y: 0 to 1 }, with the matches its teams come from.
// The final is in the middle, and the matches that lead to it spread out above and below.
export function placeBracket(nodes) {
  const byKey = new Map(nodes.map((node) => [node.key, node]));
  const places = new Map();

  function place(node, y, span) {
    const feeders = [node.home.from.winnerOf, node.away.from.winnerOf];
    places.set(node.key, { x: node.round - 1, y, from: feeders.filter(Boolean) });
    feeders.forEach((key, index) => {
      if (!key) return;
      // On its own, it sits level with the match it leads to.
      const offset = feeders.every(Boolean) ? (index === 0 ? -1 : 1) * (span / 4) : 0;
      place(byKey.get(key), y + offset, feeders.every(Boolean) ? span / 2 : span);
    });
  }
  if (nodes.length > 0) place(nodes.at(-1), 0.5, 1);
  return places;
}

// Drawn as a tree only while the cards are large enough to read.
export const fitsAsTree = (nodes) =>
  Math.max(0, ...Object.values(Object.groupBy(nodes, ({ round }) => round)).map((round) => round.length)) <= 4;
