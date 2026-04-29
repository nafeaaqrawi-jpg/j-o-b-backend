import crypto from 'crypto';
import { eq, and, or } from 'drizzle-orm';
import { db } from '../lib/db';
import {
  coffeeChats,
  connections,
  studentProfiles,
  professionals,
  companies,
  users,
} from '../db/schema';
import { AppError } from '../middleware/error.middleware';
import { env } from '../config/env';
import type { CoffeeChat } from '../db/schema';
import { google } from 'googleapis';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CreateCoffeeChatInput {
  connectionId: string;
  proposedTimes: string[];
  note?: string;
}

export interface ConfirmCoffeeChatInput {
  confirmedTime: string;
}

export interface CoffeeChatWithDetails {
  id: string;
  connectionId: string;
  proposedTimes: string[];
  confirmedTime: Date | null;
  status: 'proposed' | 'confirmed' | 'cancelled' | 'completed';
  googleEventId: string | null;
  meetLink: string | null;
  createdAt: Date;
  professionalFirstName: string;
  professionalLastName: string;
  professionalRole: string;
  companyName: string;
  studentFirstName: string | null;
  studentLastName: string | null;
}

export interface CalendarEventParams {
  summary: string;
  description: string;
  startTime: string;
  endTime: string;
  attendeeEmails: string[];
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

// ─── Create coffee chat ───────────────────────────────────────────────────────

export async function createCoffeeChat(
  userId: string,
  input: CreateCoffeeChatInput,
): Promise<CoffeeChat> {
  const studentId = await requireStudentProfileId(userId);

  // Verify connection exists, belongs to student, and is accepted
  const [connection] = await db
    .select({ id: connections.id, status: connections.status })
    .from(connections)
    .where(
      and(
        eq(connections.id, input.connectionId),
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
      'Coffee chats can only be proposed on accepted connections.',
      403,
      'CONNECTION_NOT_ACCEPTED',
    );
  }

  const [chat] = await db
    .insert(coffeeChats)
    .values({
      id: crypto.randomUUID(),
      connectionId: input.connectionId,
      proposedTimes: input.proposedTimes,
      status: 'proposed',
    })
    .returning();

  if (!chat) {
    throw new AppError('Failed to create coffee chat.', 500, 'INSERT_FAILED');
  }

  return chat;
}

// ─── List coffee chats ────────────────────────────────────────────────────────

export async function listCoffeeChats(
  userId: string,
): Promise<CoffeeChatWithDetails[]> {
  const studentId = await requireStudentProfileId(userId);

  // Fetch all connections belonging to this student
  const studentConnections = await db
    .select({ id: connections.id })
    .from(connections)
    .where(eq(connections.studentId, studentId));

  if (studentConnections.length === 0) {
    return [];
  }

  const connectionIds = studentConnections.map((c) => c.id);

  const rows = await db
    .select({
      id: coffeeChats.id,
      connectionId: coffeeChats.connectionId,
      proposedTimes: coffeeChats.proposedTimes,
      confirmedTime: coffeeChats.confirmedTime,
      status: coffeeChats.status,
      googleEventId: coffeeChats.googleEventId,
      meetLink: coffeeChats.meetLink,
      createdAt: coffeeChats.createdAt,
      professionalFirstName: professionals.firstName,
      professionalLastName: professionals.lastName,
      professionalRole: professionals.role,
      companyName: companies.name,
      studentFirstName: studentProfiles.firstName,
      studentLastName: studentProfiles.lastName,
    })
    .from(coffeeChats)
    .innerJoin(connections, eq(coffeeChats.connectionId, connections.id))
    .innerJoin(professionals, eq(connections.professionalId, professionals.id))
    .innerJoin(companies, eq(professionals.companyId, companies.id))
    .innerJoin(studentProfiles, eq(connections.studentId, studentProfiles.id))
    .where(
      or(
        ...connectionIds.map((cid) => eq(coffeeChats.connectionId, cid)),
      ),
    )
    .orderBy(coffeeChats.createdAt);

  return rows.map((row) => ({
    ...row,
    proposedTimes: row.proposedTimes as string[],
  }));
}

// ─── Confirm coffee chat ──────────────────────────────────────────────────────

export async function confirmCoffeeChat(
  chatId: string,
  userId: string,
  input: ConfirmCoffeeChatInput,
): Promise<CoffeeChat> {
  const [chat] = await db
    .select()
    .from(coffeeChats)
    .where(eq(coffeeChats.id, chatId))
    .limit(1);

  if (!chat) {
    throw new AppError('Coffee chat not found.', 404, 'NOT_FOUND');
  }

  if (chat.status !== 'proposed') {
    throw new AppError(
      'Only proposed coffee chats can be confirmed.',
      409,
      'INVALID_STATUS',
    );
  }

  const proposedTimes = chat.proposedTimes as string[];

  if (!proposedTimes.includes(input.confirmedTime)) {
    throw new AppError(
      'The confirmed time must be one of the originally proposed times.',
      422,
      'INVALID_CONFIRMED_TIME',
    );
  }

  const [updated] = await db
    .update(coffeeChats)
    .set({
      status: 'confirmed',
      confirmedTime: new Date(input.confirmedTime),
    })
    .where(eq(coffeeChats.id, chatId))
    .returning();

  if (!updated) {
    throw new AppError('Failed to confirm coffee chat.', 500, 'UPDATE_FAILED');
  }

  // Attempt Google Calendar event creation if credentials are available
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    try {
      await createCalendarEventForChat(updated, userId);
    } catch {
      // Calendar creation is non-blocking — log but do not fail the response
      console.error('[CoffeeChat] Google Calendar event creation failed silently');
    }
  }

  return updated;
}

// ─── Create calendar event for a confirmed chat ───────────────────────────────

export async function createCalendarEventForChat(
  chat: CoffeeChat,
  userId: string,
): Promise<CoffeeChat | null> {
  if (!chat.confirmedTime) {
    throw new AppError('Coffee chat has no confirmed time.', 422, 'NO_CONFIRMED_TIME');
  }

  // Gather attendee emails: requesting user + professional's verified email
  const [connection] = await db
    .select({
      professionalId: connections.professionalId,
      studentId: connections.studentId,
    })
    .from(connections)
    .where(eq(connections.id, chat.connectionId))
    .limit(1);

  if (!connection) {
    throw new AppError('Connection not found.', 404, 'NOT_FOUND');
  }

  const [professional, studentUser, studentProfile] = await Promise.all([
    db
      .select({ verifiedEmail: professionals.verifiedEmail, firstName: professionals.firstName })
      .from(professionals)
      .where(eq(professionals.id, connection.professionalId))
      .limit(1)
      .then((r) => r[0]),
    db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
      .then((r) => r[0]),
    db
      .select({ firstName: studentProfiles.firstName })
      .from(studentProfiles)
      .where(eq(studentProfiles.id, connection.studentId))
      .limit(1)
      .then((r) => r[0]),
  ]);

  if (!professional || !studentUser) {
    return null;
  }

  const attendeeEmails = [studentUser.email];
  if (professional.verifiedEmail) {
    attendeeEmails.push(professional.verifiedEmail);
  }

  // Build event: 30 min duration
  const startTime = chat.confirmedTime.toISOString();
  const endTime = new Date(chat.confirmedTime.getTime() + 30 * 60 * 1000).toISOString();

  const eventResult = await createGoogleCalendarEvent(
    {
      summary: `J-O-B Coffee Chat: ${studentProfile?.firstName ?? 'Student'} × ${professional.firstName}`,
      description: 'Coffee chat arranged through the J-O-B professional networking platform.',
      startTime,
      endTime,
      attendeeEmails,
    },
  );

  if (!eventResult) {
    return null;
  }

  const [updatedChat] = await db
    .update(coffeeChats)
    .set({
      googleEventId: eventResult.eventId,
      meetLink: eventResult.meetLink,
    })
    .where(eq(coffeeChats.id, chat.id))
    .returning();

  return updatedChat ?? null;
}

// ─── Google Calendar integration ──────────────────────────────────────────────

interface GoogleEventResult {
  eventId: string;
  meetLink: string | null;
}

async function createGoogleCalendarEvent(
  params: CalendarEventParams,
): Promise<GoogleEventResult | null> {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_REFRESH_TOKEN) {
    return null;
  }

  const auth = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI,
  );

  auth.setCredentials({ refresh_token: env.GOOGLE_REFRESH_TOKEN });

  const calendar = google.calendar({ version: 'v3', auth });

  const response = await calendar.events.insert({
    calendarId: 'primary',
    conferenceDataVersion: 1,
    requestBody: {
      summary: params.summary,
      description: params.description,
      start: { dateTime: params.startTime, timeZone: 'America/New_York' },
      end: { dateTime: params.endTime, timeZone: 'America/New_York' },
      attendees: params.attendeeEmails.map((email) => ({ email })),
      conferenceData: {
        createRequest: {
          requestId: crypto.randomUUID(),
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      },
    },
  });

  const event = response.data;
  const meetLink =
    event.conferenceData?.entryPoints?.find((e) => e.entryPointType === 'video')?.uri ?? null;

  return {
    eventId: event.id ?? crypto.randomUUID(),
    meetLink,
  };
}

// ─── Google OAuth helpers ─────────────────────────────────────────────────────

export function getGoogleAuthUrl(): string {
  const oauth2Client = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI,
  );

  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/calendar.events'],
    prompt: 'consent',
  });
}

export async function exchangeGoogleCode(
  code: string,
): Promise<{ accessToken: string; refreshToken: string | null | undefined }> {
  const oauth2Client = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI,
  );

  const { tokens } = await oauth2Client.getToken(code);
  return {
    accessToken: tokens.access_token ?? '',
    refreshToken: tokens.refresh_token,
  };
}
