import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import authRouter from './routes/auth.js';
import projectsRouter from './routes/projects.js';
import invitesRouter from './routes/invites.js';
import floorsRouter from './routes/floors.js';
import materialsRouter, { globalRouter as globalMaterialsRouter } from './routes/materials.js';
import commentsRouter from './routes/comments.js';

const app = express();
const PORT = process.env.PORT || 4000;
const CORS_ORIGINS = (process.env.ARCHTECH_CORS_ORIGINS || 'http://localhost:5173')
  .split(',').map(s => s.trim());

app.use(cors({
  origin: (origin, cb) => cb(null, !origin || CORS_ORIGINS.includes(origin)),
  credentials: true
}));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/api/v1/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/materials', globalMaterialsRouter);

// Invite preview lives here (unauthenticated); designer-authenticated invite CRUD
// is mounted inside invitesRouter under /projects/:projectId/invites.
app.use('/api/v1', invitesRouter);

app.use('/api/v1/projects', projectsRouter);
app.use('/api/v1/projects/:projectId/floors', floorsRouter);
app.use('/api/v1/projects/:projectId', materialsRouter);
app.use('/api/v1/projects/:projectId', commentsRouter);

// Not-found → JSON envelope so the frontend never surprise-parses HTML.
app.use((req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route: ${req.method} ${req.path}` } });
});

// Error handler → JSON envelope.
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  const code = err.code || 'SERVER_ERROR';
  if (status >= 500) console.error('[api]', err);
  res.status(status).json({
    error: {
      code,
      message: err.message || 'Internal error',
      ...(err.details ? { details: err.details } : {})
    }
  });
});

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain || process.env.ARCHTECH_ALWAYS_LISTEN) {
  app.listen(PORT, () => console.log(`[arch-tech api] listening on :${PORT}`));
}

export default app;
