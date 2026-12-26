import { Router } from 'express';

export function createHealthRouter({ getDatabaseState }) {
  const router = Router();

  router.get('/', (req, res) => {
    const database = getDatabaseState();
    const healthy = database === 'connected';

    res.set('Cache-Control', 'no-store');
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      database,
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  return router;
}
