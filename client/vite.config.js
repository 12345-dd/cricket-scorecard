import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import { APP_NAME } from '@cricket/shared';
import { theme } from './theme.js';
import { offlinePlugin } from './vite/offlinePlugin.js';
import { themePlugin } from './vite/themePlugin.js';

const namePlugin = { name: 'app-name', transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', APP_NAME) };

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), ['APP_PORT', 'API_URL']);
  const api = env.API_URL || 'http://127.0.0.1:4000';
  return {
    plugins: [react(), tailwindcss(), themePlugin(theme), namePlugin, offlinePlugin()],
    server: {
      port: Number(env.APP_PORT) || 5180,
      strictPort: true,
      proxy: {
        '/api': api,
        // Live scores.
        '/socket.io': { target: api, ws: true },
      },
    },
  };
});
