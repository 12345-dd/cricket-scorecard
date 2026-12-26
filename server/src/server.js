import { createServer } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, getDatabaseState } from './config/database.js';
import { loadEnv } from './config/env.js';

const env = loadEnv();
const shutdown = new AbortController();
const server = createServer(createApp({ env, getDatabaseState }));

server.on('error', (error) => {
  console.error(`Server failed: ${error.message}`);
  process.exit(1);
});
server.listen(env.PORT, () => console.log(`API listening on http://localhost:${env.PORT}`));

// Listen first so /api/health can report a database outage.
connectDatabase(env.MONGODB_URI, { signal: shutdown.signal });

for (const event of ['SIGINT', 'SIGTERM']) {
  process.once(event, () => {
    shutdown.abort();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
