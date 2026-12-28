import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const template = new URL('./serviceWorker.js', import.meta.url);

// Writes sw.js next to the built app, listing every file the app needs. Not used by `npm run dev`.
export function offlinePlugin() {
  return {
    name: 'app-offline',
    apply: 'build',
    async writeBundle({ dir }, bundle) {
      const files = Object.keys(bundle).filter((name) => name !== 'index.html' && !name.endsWith('.map'));
      const source = await readFile(template, 'utf8');
      // Asset names change with their content, and index.html names the assets.
      const version = createHash('sha256').update(source).update(await readFile(join(dir, 'index.html'))).update(files.sort().join()).digest('hex').slice(0, 12);
      const urls = ['/', ...files.map((name) => `/${name}`)];
      await writeFile(join(dir, 'sw.js'), source.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(urls)));
    },
  };
}
