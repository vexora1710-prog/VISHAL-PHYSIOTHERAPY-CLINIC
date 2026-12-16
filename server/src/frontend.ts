import express, { type Express } from 'express';
import { resolve } from 'node:path';

export function serveFrontend(app: Express, buildDirectory: string): void {
  app.use(express.static(buildDirectory, { index: false }));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/') || /\.[^/]+$/.test(req.path)) {
      return next();
    }

    res.sendFile(resolve(buildDirectory, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}
