import './config/env'; // Must be first — validates env and exits on misconfiguration
import { createServer } from 'http';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { Server as SocketServer } from 'socket.io';
import { env } from './config/env';
import apiRoutes from './routes/index';
import { errorMiddleware } from './middleware/error.middleware';
import { verifyToken } from './utils/jwt';
import { setSocketServer } from './services/message.service';

const app = express();

// ─── Security headers ─────────────────────────────────────────────────────────
app.use(helmet());

// ─── CORS ─────────────────────────────────────────────────────────────────────
const allowedOrigins = new Set([env.FRONTEND_URL, 'http://localhost:3000']);

app.use(
  cors({
    origin: (origin, callback) => {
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

// ─── HTTP server + Socket.io ──────────────────────────────────────────────────
const httpServer = createServer(app);

const io = new SocketServer(httpServer, {
  cors: {
    origin: [...allowedOrigins],
    credentials: true,
  },
});

// Wire Socket.io server into the message service so it can emit events
setSocketServer(io);

// JWT auth middleware for socket connections
io.use((socket, next) => {
  try {
    // Accept token from socket handshake auth.token or cookie header
    const token =
      (socket.handshake.auth['token'] as string | undefined) ??
      extractTokenFromCookie(socket.handshake.headers.cookie);

    if (!token) {
      next(new Error('Authentication required.'));
      return;
    }

    const payload = verifyToken(token);
    socket.data['user'] = payload;
    next();
  } catch {
    next(new Error('Invalid or expired token.'));
  }
});

io.on('connection', (socket) => {
  socket.on('join_connection', (connectionId: string) => {
    if (typeof connectionId === 'string' && connectionId.length > 0) {
      void socket.join(connectionId);
    }
  });

  socket.on('leave_connection', (connectionId: string) => {
    if (typeof connectionId === 'string' && connectionId.length > 0) {
      void socket.leave(connectionId);
    }
  });
});

// ─── Start ────────────────────────────────────────────────────────────────────
httpServer.listen(env.PORT, () => {
  console.log(`[J-O-B] Server running on port ${env.PORT} (${env.NODE_ENV})`);
});

export { io };
export default app;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractTokenFromCookie(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined;
  const match = cookieHeader.match(/(?:^|;\s*)token=([^;]+)/);
  return match?.[1];
}
