import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { AppError } from '../../utils/app-error.js';
import { Match } from '../matches/match.model.js';
import { openTournament } from '../tournaments/tournaments.service.js';

const roomOf = (matchId) => `match:${matchId}`;

async function findMatch(userId, { tournamentId, matchId } = {}) {
  await openTournament(tournamentId, userId);
  const match = mongoose.isValidObjectId(matchId) && (await Match.findOne({ _id: matchId, tournamentId }));
  if (!match) throw new AppError(404, 'NOT_FOUND', 'This match is no longer in the fixtures');
  return match;
}

// Sends matches to everyone watching them:
//   match:entries { matchId, entries, status, lastSeq, result, score }  new log entries
//   match:changed { matchId }                                          toss, day, time or scorer changed
// Watch first and then fetch the log, so nothing falls in between. A gap in seq means fetch it again.
export function createLive({ tokens, getDatabaseState }) {
  const io = new Server({ serveClient: false, maxHttpBufferSize: 10_000 });

  io.use(async (socket, next) => {
    const { token } = socket.handshake.auth;
    socket.data.userId = typeof token === 'string' ? await tokens.verifyAccessToken(token) : null;
    next(socket.data.userId ? undefined : new Error('NOT_SIGNED_IN'));
  });

  io.on('connection', (socket) => {
    socket.on('match:watch', async (request, reply) => {
      if (typeof reply !== 'function') return;
      try {
        if (getDatabaseState() !== 'connected') {
          throw new AppError(503, 'DATABASE_UNAVAILABLE', 'The service is temporarily unavailable');
        }
        const match = await findMatch(socket.data.userId, request ?? {});
        await socket.join(roomOf(match.id));
        reply({ ok: true });
      } catch (error) {
        if (!(error instanceof AppError)) console.error(error);
        reply({ ok: false, code: error instanceof AppError ? error.code : 'INTERNAL_ERROR' });
      }
    });
    socket.on('match:leave', (matchId) => socket.leave(roomOf(matchId)));
  });

  return {
    attach: (server) => io.attach(server),
    close: () => io.close(),
    publish: (matchId, name, details) => io.to(roomOf(matchId)).emit(name, { matchId: String(matchId), ...details }),
  };
}
