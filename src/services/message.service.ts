import crypto from 'crypto';
import { eq, and, isNull } from 'drizzle-orm';
import { db } from '../lib/db';
import { messages, connections, studentProfiles } from '../db/schema';
import { AppError } from '../middleware/error.middleware';
import type { Message } from '../db/schema';
import type { Server as SocketServer } from 'socket.io';

// Module-level io reference — set once at startup by server.ts
let io: SocketServer | null = null;

export function setSocketServer(server: SocketServer): void {
  io = server;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SendMessageInput {
  body: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function requireStudentProfileId(userId: string): Promise<string> {
  const [profile] = await db
    .select({ id: studentProfiles.id })
    .from(studentProfiles)
    .where(eq(studentProfiles.userId, userId))
    .limit(1);

  if (!profile) {
    throw new AppError('Student profile not found.', 404, 'PROFILE_NOT_FOUND');
  }

  return profile.id;
}

async function requireAcceptedConnection(
  connectionId: string,
  studentId: string,
): Promise<void> {
  const [connection] = await db
    .select({ id: connections.id, status: connections.status })
    .from(connections)
    .where(
      and(
        eq(connections.id, connectionId),
        eq(connections.studentId, studentId),
      ),
    )
    .limit(1);

  if (!connection) {
    throw new AppError(
      'Connection not found or you are not a participant.',
      404,
      'NOT_FOUND',
    );
  }

  if (connection.status !== 'accepted') {
    throw new AppError(
      'Messaging is only available on accepted connections.',
      403,
      'CONNECTION_NOT_ACCEPTED',
    );
  }
}

// ─── Get messages ─────────────────────────────────────────────────────────────

export async function getMessages(
  connectionId: string,
  userId: string,
): Promise<Message[]> {
  const studentId = await requireStudentProfileId(userId);

  // Verify the connection belongs to this student (also validates existence)
  const [connection] = await db
    .select({ id: connections.id })
    .from(connections)
    .where(
      and(
        eq(connections.id, connectionId),
        eq(connections.studentId, studentId),
      ),
    )
    .limit(1);

  if (!connection) {
    throw new AppError(
      'Connection not found or you are not a participant.',
      404,
      'NOT_FOUND',
    );
  }

  // Fetch messages + mark unread ones as read in a single transaction-like batch
  const [allMessages] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(eq(messages.connectionId, connectionId))
      .orderBy(messages.createdAt),
    // Mark all unread messages sent to this user as read
    db
      .update(messages)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(messages.connectionId, connectionId),
          isNull(messages.readAt),
        ),
      ),
  ]);

  return allMessages;
}

// ─── Send message ─────────────────────────────────────────────────────────────

export async function sendMessage(
  connectionId: string,
  userId: string,
  input: SendMessageInput,
): Promise<Message> {
  const studentId = await requireStudentProfileId(userId);

  await requireAcceptedConnection(connectionId, studentId);

  const [message] = await db
    .insert(messages)
    .values({
      id: crypto.randomUUID(),
      connectionId,
      senderId: userId,
      senderRole: 'student',
      body: input.body,
    })
    .returning();

  if (!message) {
    throw new AppError('Failed to send message.', 500, 'INSERT_FAILED');
  }

  // Emit real-time event to all sockets in the connection room
  if (io) {
    io.to(connectionId).emit('new_message', message);
  }

  return message;
}
