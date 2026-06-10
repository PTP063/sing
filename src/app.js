import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import containersRouter from './routes/containers.js';
import treesRouter from './routes/trees.js';
import permissionsRouter from './routes/permissions.js';
import versionsRouter from './routes/versions.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));
  app.use(morgan('dev'));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'singularity' });
  });

  app.use('/api/containers', containersRouter);
  app.use('/api/containers/:containerId/tree', treesRouter);
  app.use('/api/containers/:containerId/permissions', permissionsRouter);
  app.use('/api/containers/:containerId/versions', versionsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
