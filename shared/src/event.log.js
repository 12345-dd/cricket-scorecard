// The log is append-only: [{ id, event }]. Undo and edit add revisions, and the
// current innings is whatever remains after applying them in order.
import { EVENT, REVISION } from './events.js';
import { applyEvent, createInnings, ScoringError, toSnapshot } from './scoring.engine.js';

export function resolveLog(entries) {
  let active = [];
  const seen = new Set();

  for (const { id, event } of entries) {
    if (seen.has(id)) throw new ScoringError('DUPLICATE_ENTRY', `Entry ${id} is in the log twice`);
    seen.add(id);

    if (!Object.hasOwn(REVISION, event.type)) {
      active.push({ ...event, id });
      continue;
    }

    const targets = new Set(event.targetIds);
    const position = active.findIndex((item) => targets.has(item.id));
    const remaining = active.filter((item) => !targets.has(item.id));
    if (active.length - remaining.length !== targets.size) {
      throw new ScoringError('UNKNOWN_TARGET', 'This event was already changed or does not exist');
    }
    if (event.type === REVISION.EVENTS_REPLACED) {
      const added = event.replacements.map((item, index) => ({ ...item, id: `${id}:${index}` }));
      remaining.splice(position, 0, ...added);
    }
    active = remaining;
  }
  return active;
}

function replay(setup, events) {
  let state = createInnings(setup);
  for (const event of events) {
    try {
      state = applyEvent(state, event);
    } catch (error) {
      if (error instanceof ScoringError) error.eventId = event.id;
      throw error;
    }
  }
  return toSnapshot(state);
}

export const computeInningsFromLog = (setup, entries) => replay(setup, resolveLog(entries));

// Undoes one step, such as picking the wrong batter.
export function undoLastAction(entries) {
  const last = resolveLog(entries).at(-1);
  return last ? { type: REVISION.EVENTS_VOIDED, targetIds: [last.id] } : null;
}

// Undoes the last ball and anything chosen after it, such as the new batter.
export function undoLastBall(entries) {
  const active = resolveLog(entries);
  const index = active.findLastIndex((event) => event.type === EVENT.DELIVERY);
  return index === -1
    ? null
    : { type: REVISION.EVENTS_VOIDED, targetIds: active.slice(index).map((event) => event.id) };
}

const allBalls = (snapshot) => snapshot.overs.flatMap((over) => over.balls);

// Shows what a revision would do, without adding it to the log.
export function previewRevision(setup, entries, revision) {
  const before = computeInningsFromLog(setup, entries);
  let after;
  try {
    after = computeInningsFromLog(setup, [...entries, { id: 'preview', event: revision }]);
  } catch (error) {
    if (!(error instanceof ScoringError)) throw error;
    const { code, message, eventId = null } = error;
    return { valid: false, error: { code, message, eventId }, before, after: null, movedBalls: [] };
  }

  // Later balls that would now belong to a different batter or bowler.
  const previous = new Map(allBalls(before).map((ball) => [ball.id, ball]));
  const movedBalls = allBalls(after).flatMap((ball) => {
    const old = previous.get(ball.id);
    if (!old || (old.strikerId === ball.strikerId && old.bowlerId === ball.bowlerId)) return [];
    const pick = ({ strikerId, bowlerId }) => ({ strikerId, bowlerId });
    return [{ id: ball.id, from: pick(old), to: pick(ball) }];
  });
  return { valid: true, error: null, before, after, movedBalls };
}
