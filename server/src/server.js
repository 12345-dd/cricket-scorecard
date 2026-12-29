import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, getDatabaseState } from './config/database.js';
import { loadEnv } from './config/env.js';
import { createMailer } from './config/mailer.js';
import { loadGoogleKeys } from './modules/auth/google.js';
import { createTokens } from './modules/auth/tokens.js';
import { createLive } from './modules/scoring/live.js';

const env = loadEnv();
const shutdown = new AbortController();
const live = createLive({ tokens: createTokens(env.JWT_SECRET), getDatabaseState });
const server = createServer(
  createApp({
    env,
    getDatabaseState,
    publish: live.publish,
    sendMail: createMailer(env),
    // While developing, Vite serves the app.
    clientDirectory: env.NODE_ENV === 'production' ? fileURLToPath(new URL('../../client/dist', import.meta.url)) : undefined,
  }),
);
live.attach(server);

server.on('error', (error) => {
  console.error(`Server failed: ${error.message}`);
  process.exit(1);
});
server.listen(env.PORT, () => console.log(`Listening on port ${env.PORT} (${env.NODE_ENV})`));

// Listen first so /api/health can report a database outage.
connectDatabase(env.MONGODB_URI, { signal: shutdown.signal });
if (env.GOOGLE_CLIENT_ID) loadGoogleKeys().catch(() => console.error('Could not reach Google. Trying again when someone signs in with it.'));

for (const event of ['SIGINT', 'SIGTERM']) {
  process.once(event, () => {
    shutdown.abort();
    // Disconnects everyone watching, then closes the server itself.
    live.close().then(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
