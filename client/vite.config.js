import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { theme } from './theme.js';
import { offlinePlugin } from './vite/offlinePlugin.js';
import { themePlugin } from './vite/themePlugin.js';

export default defineConfig({
  plugins: [react(), tailwindcss(), themePlugin(theme), offlinePlugin()],
  server: {
    port: 5180,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:4000',
      // Live scores.
      '/socket.io': { target: 'http://127.0.0.1:4000', ws: true },
    },
  },
});
