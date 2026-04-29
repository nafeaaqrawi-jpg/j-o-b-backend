import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as connectionService from '../services/connection.service';

// ─── Zod schemas ──────────────────────────────────────────────────────────────

export const createConnectionSchema = z.object({
  professionalId: z.string().uuid('professionalId must be a valid UUID.'),
  introNote: z.string().max(500, 'Intro note must be under 500 characters.').optional(),
});

// ─── Handlers ─────────────────────────────────────────────────────────────────

export async function createConnection(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof createConnectionSchema>;
    const connection = await connectionService.createConnection(req.user!.userId, input);
    res.status(201).json({ success: true, data: { connection } });
  } catch (err) {
    next(err);
  }
}

export async function listConnections(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Only student connections are implemented — professionals return empty
    if (req.user!.role !== 'student') {
      res.json({ success: true, data: { connections: [] } });
      return;
    }

    const connections = await connectionService.listConnectionsForStudent(req.user!.userId);
    res.json({ success: true, data: { connections } });
  } catch (err) {
    next(err);
  }
}

export async function acceptConnection(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const connection = await connectionService.acceptConnection(
      req.params['id'] as string,
    );
    res.json({ success: true, data: { connection } });
  } catch (err) {
    next(err);
  }
}

export async function declineConnection(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const connection = await connectionService.declineConnection(
      req.params['id'] as string,
    );
    res.json({ success: true, data: { connection } });
  } catch (err) {
    next(err);
  }
}
