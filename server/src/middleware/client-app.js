import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import compression from 'compression';
import express from 'express';

// Serves the built app, so one address is enough for everything. directory: made by `npm run build`.
export function clientApp(directory) {
  const page = join(directory, 'index.html');
  if (!existsSync(page)) throw new Error('The app is not built yet. Run "npm run build" first');

  const router = express.Router();
  router.use(compression());
  // The names of these files change with their content.
  router.use('/assets', express.static(join(directory, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  router.use(express.static(directory, { dotfiles: 'allow', index: false, cacheControl: false, setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));
  // Every other address without a dot is a page, which the app itself works out.
  router.use((req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) || basename(req.path).includes('.')) return next();
    res.set('Cache-Control', 'no-cache').sendFile(page);
  });
  return router;
}
