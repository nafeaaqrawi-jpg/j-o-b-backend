import crypto from 'crypto';
import { eq, and, or } from 'drizzle-orm';
import { db } from '../lib/db';
import {
  connections,
  studentProfiles,
  professionals,
  companies,
  messages,
  coffeeChats,
} from '../db/schema';
import { AppError } from '../middleware/error.middleware';
import type { Connection } from '../db/schema';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CreateConnectionInput {
  professionalId: string;
  introNote?: string;
}

export interface ConnectionWithDetails {
  id: string;
  status: 'pending' | 'accepted' | 'declined';
  introNote: string | null;
  createdAt: Date;
  professionalId: string;
  professionalFirstName: string;
  professionalLastName: string;
  professionalRole: string;
  professionalHeadshotUrl: string | null;
  companyName: string;
  companyIndustry: 'finance' | 'tech' | 'consulting' | 'other';
  lastMessageBody: string | null;
  lastMessageAt: Date | null;
  coffeeChatStatus: 'proposed' | 'confirmed' | 'cancelled' | 'completed' | null;
}

// ─── Resolve student profile id ───────────────────────────────────────────────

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

// ─── Create connection ────────────────────────────────────────────────────────

export async function createConnection(
  userId: string,
  input: CreateConnectionInput,
): Promise<Connection> {
  const studentId = await requireStudentProfileId(userId);

  // Verify professional exists
  const [professional] = await db
    .select({ id: professionals.id })
    .from(professionals)
    .where(eq(professionals.id, input.professionalId))
    .limit(1);

  if (!professional) {
    throw new AppError('Professional not found.', 404, 'PROFESSIONAL_NOT_FOUND');
  }

  // Prevent duplicate connections
  const [existing] = await db
    .select({ id: connections.id })
    .from(connections)
    .where(
      and(
        eq(connections.studentId, studentId),
        eq(connections.professionalId, input.professionalId),
      ),
    )
    .limit(1);

  if (existing) {
    throw new AppError(
      'A connection request with this professional already exists.',
      409,
      'CONNECTION_EXISTS',
    );
  }

  const [connection] = await db
    .insert(connections)
    .values({
      id: crypto.randomUUID(),
      studentId,
      professionalId: input.professionalId,
      introNote: input.introNote ?? null,
      status: 'pending',
    })
    .returning();

  if (!connection) {
    throw new AppError('Failed to create connection.', 500, 'INSERT_FAILED');
  }

  return connection;
}

// ─── List connections for a student ──────────────────────────────────────────

export async function listConnectionsForStudent(
  userId: string,
): Promise<ConnectionWithDetails[]> {
  const studentId = await requireStudentProfileId(userId);

  // Fetch all connections for this student with joined professional + company data
  const rows = await db
    .select({
      id: connections.id,
      status: connections.status,
      introNote: connections.introNote,
      createdAt: connections.createdAt,
      professionalId: professionals.id,
      professionalFirstName: professionals.firstName,
      professionalLastName: professionals.lastName,
      professionalRole: professionals.role,
      professionalHeadshotUrl: professionals.headshotUrl,
      companyName: companies.name,
      companyIndustry: companies.industry,
    })
    .from(connections)
    .innerJoin(professionals, eq(connections.professionalId, professionals.id))
    .innerJoin(companies, eq(professionals.companyId, companies.id))
    .where(eq(connections.studentId, studentId))
    .orderBy(connections.createdAt);

  if (rows.length === 0) {
    return [];
  }

  const connectionIds = rows.map((r) => r.id);

  // Batch-fetch last message per connection (no N+1)
  // We use a correlated subquery approach: get all messages then reduce in JS
  const [allLastMessages, allCoffeeChats] = await Promise.all([
    db
      .select({
        connectionId: messages.connectionId,
        body: messages.body,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(
        or(
          ...connectionIds.map((cid) => eq(messages.connectionId, cid)),
        ),
      )
      .orderBy(messages.createdAt),

    db
      .select({
        connectionId: coffeeChats.connectionId,
        status: coffeeChats.status,
      })
      .from(coffeeChats)
      .where(
        or(
          ...connectionIds.map((cid) => eq(coffeeChats.connectionId, cid)),
        ),
      ),
  ]);

  // Reduce to last message per connection (messages are ordered ASC so last is the latest)
  const lastMessageMap = new Map<
    string,
    { body: string; createdAt: Date }
  >();
  for (const msg of allLastMessages) {
    lastMessageMap.set(msg.connectionId, {
      body: msg.body,
      createdAt: msg.createdAt,
    });
  }

  // Most recent coffee chat status per connection
  const coffeeChatStatusMap = new Map<
    string,
    'proposed' | 'confirmed' | 'cancelled' | 'completed'
  >();
  for (const chat of allCoffeeChats) {
    coffeeChatStatusMap.set(chat.connectionId, chat.status);
  }

  return rows.map((row) => {
    const lastMsg = lastMessageMap.get(row.id);
    return {
      ...row,
      lastMessageBody: lastMsg?.body ?? null,
      lastMessageAt: lastMsg?.createdAt ?? null,
      coffeeChatStatus: coffeeChatStatusMap.get(row.id) ?? null,
    };
  });
}

// ─── Accept connection ────────────────────────────────────────────────────────

export async function acceptConnection(connectionId: string): Promise<Connection> {
  const [existing] = await db
    .select()
    .from(connections)
    .where(eq(connections.id, connectionId))
    .limit(1);

  if (!existing) {
    throw new AppError('Connection not found.', 404, 'NOT_FOUND');
  }

  if (existing.status !== 'pending') {
    throw new AppError(
      'Only pending connections can be accepted.',
      409,
      'INVALID_STATUS',
    );
  }

  const [updated] = await db
    .update(connections)
    .set({ status: 'accepted' })
    .where(eq(connections.id, connectionId))
    .returning();

  if (!updated) {
    throw new AppError('Failed to update connection.', 500, 'UPDATE_FAILED');
  }

  return updated;
}

// ─── Decline connection ───────────────────────────────────────────────────────

export async function declineConnection(connectionId: string): Promise<Connection> {
  const [existing] = await db
    .select()
    .from(connections)
    .where(eq(connections.id, connectionId))
    .limit(1);

  if (!existing) {
    throw new AppError('Connection not found.', 404, 'NOT_FOUND');
  }

  if (existing.status !== 'pending') {
    throw new AppError(
      'Only pending connections can be declined.',
      409,
      'INVALID_STATUS',
    );
  }

  const [updated] = await db
    .update(connections)
    .set({ status: 'declined' })
    .where(eq(connections.id, connectionId))
    .returning();

  if (!updated) {
    throw new AppError('Failed to update connection.', 500, 'UPDATE_FAILED');
  }

  return updated;
}

// ─── Verify connection participant ────────────────────────────────────────────

/**
 * Verifies the requesting user is a participant in the connection (student side only for now).
 * Returns the connection if valid.
 */
export async function requireConnectionParticipant(
  connectionId: string,
  userId: string,
): Promise<Connection> {
  const [profile] = await db
    .select({ id: studentProfiles.id })
    .from(studentProfiles)
    .where(eq(studentProfiles.userId, userId))
    .limit(1);

  if (!profile) {
    throw new AppError('Student profile not found.', 404, 'PROFILE_NOT_FOUND');
  }

  const [connection] = await db
    .select()
    .from(connections)
    .where(
      and(
        eq(connections.id, connectionId),
        eq(connections.studentId, profile.id),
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

  return connection;
}
