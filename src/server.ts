import './config/env'; // Must be first — validates env and exits on misconfiguration
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import apiRoutes from './routes/index';
import { errorMiddleware } from './middleware/error.middleware';

const app = express();

// ─── Security headers ─────────────────────────────────────────────────────────
app.use(helmet());

// ─── CORS ─────────────────────────────────────────────────────────────────────
// Allowed origins: configured FRONTEND_URL + localhost fallback for dev
const allowedOrigins = new Set([env.FRONTEND_URL, 'http://localhost:3000']);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server requests (no origin) only in development
      if (!origin && env.NODE_ENV === 'development') {
        callback(null, true);
        return;
      }
      if (origin && allowedOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

// ─── Body parsing + cookies ───────────────────────────────────────────────────
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: true, limit: '256kb' }));
app.use(cookieParser());

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', version: '1.0.0' } });
});

// ─── API routes ───────────────────────────────────────────────────────────────
app.use('/api', apiRoutes);

// ─── 404 handler ─────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'The requested endpoint does not exist.',
    code: 'NOT_FOUND',
  });
});

// ─── Central error handler ────────────────────────────────────────────────────
app.use(errorMiddleware);

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(env.PORT, () => {
  console.log(`[J-O-B] Server running on port ${env.PORT} (${env.NODE_ENV})`);
});

export default app;
