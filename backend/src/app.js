import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { requireCustomHeader, CSRF_HEADER } from './middleware/csrf.js';
import { mongoSanitize } from './utils/sanitize.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import metaRoutes from './routes/metaRoutes.js';
import careerRoutes from './routes/careerRoutes.js';
import roadmapRoutes from './routes/roadmapRoutes.js';
import skillRoutes from './routes/skillRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import resourceRoutes from './routes/resourceRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import resumeRoutes from './routes/resumeRoutes.js';
import readinessRoutes from './routes/readinessRoutes.js';
import progressRoutes from './routes/progressRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import suggestionRoutes from './routes/suggestionRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import savedRoutes from './routes/savedRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.trustProxy) app.set('trust proxy', /^\d+$/.test(env.trustProxy) ? Number(env.trustProxy) : env.trustProxy);

  app.use(
    helmet({
      // The SPA is served by this server in production; Vite injects no inline scripts besides our theme bootstrap.
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'script-src': ["'self'", "'unsafe-inline'"],
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
          'img-src': ["'self'", 'data:'],
          'connect-src': ["'self'", ...env.clientUrls],
          'frame-ancestors': ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(compression());
  app.use(
    cors({
      origin(origin, cb) {
        // Same-origin / curl requests have no Origin header.
        if (!origin || env.clientUrls.includes(origin)) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', CSRF_HEADER],
      maxAge: 600,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '200kb' }));
  app.use(mongoSanitize);

  app.get('/api/health', (_req, res) => {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    const dbState = states[mongoose.connection.readyState] || 'unknown';
    res.status(dbState === 'connected' ? 200 : 503).json({ ok: dbState === 'connected', db: dbState, uptime: Math.round(process.uptime()) });
  });

  app.use('/api', globalLimiter, requireCustomHeader);
  app.use('/api/auth', authRoutes);
  app.use('/api/meta', metaRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/careers', careerRoutes);
  app.use('/api/roadmaps', roadmapRoutes);
  app.use('/api/skills', skillRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/interview', interviewRoutes);
  app.use('/api/resume', resumeRoutes);
  app.use('/api/readiness', readinessRoutes);
  app.use('/api/progress', progressRoutes);
  app.use('/api/suggestions', suggestionRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/saved', savedRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api', apiNotFound);

  // Production: serve the built React app from the same origin (cookies then need no cross-site settings).
  const dist = path.resolve(__dirname, '../../frontend/dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist, { index: false, maxAge: env.isProd ? '1h' : 0 }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
