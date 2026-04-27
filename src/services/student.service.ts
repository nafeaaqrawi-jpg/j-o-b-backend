import crypto from 'crypto';
import { eq, and } from 'drizzle-orm';
import { db } from '../lib/db';
import { studentProfiles, studentEducation, studentExperience, users } from '../db/schema';
import { AppError } from '../middleware/error.middleware';
import type {
  StudentProfile,
  StudentEducation,
  StudentExperience,
} from '../db/schema';

// ─── Shape returned for "my profile" ─────────────────────────────────────────

export interface FullStudentProfile {
  profile: StudentProfile;
  education: StudentEducation[];
  experience: StudentExperience[];
}

// ─── Get own profile ──────────────────────────────────────────────────────────

export async function getOwnProfile(userId: string): Promise<FullStudentProfile> {
  const [profile] = await db
    .select()
    .from(studentProfiles)
    .where(eq(studentProfiles.userId, userId))
    .limit(1);

  if (!profile) {
    throw new AppError('Student profile not found.', 404, 'PROFILE_NOT_FOUND');
  }

  // Batch both sub-queries — parallel is fine; Neon HTTP handles each as independent request
  const [education, experience] = await Promise.all([
    db.select().from(studentEducation).where(eq(studentEducation.studentId, profile.id)),
    db.select().from(studentExperience).where(eq(studentExperience.studentId, profile.id)),
  ]);

  return { profile, education, experience };
}

// ─── Update own profile ───────────────────────────────────────────────────────

export type UpdateProfileInput = Partial<
  Pick<
    StudentProfile,
    | 'firstName'
    | 'lastName'
    | 'school'
    | 'degree'
    | 'major'
    | 'gradYear'
    | 'gpa'
    | 'bio'
    | 'headshotUrl'
    | 'resumeUrl'
    | 'linkedinUrl'
    | 'careerInterests'
    | 'skills'
  >
>;

export async function updateOwnProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<StudentProfile> {
  const [existing] = await db
    .select({ id: studentProfiles.id })
    .from(studentProfiles)
    .where(eq(studentProfiles.userId, userId))
    .limit(1);

  if (!existing) {
    throw new AppError('Student profile not found.', 404, 'PROFILE_NOT_FOUND');
  }

  const [updated] = await db
    .update(studentProfiles)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(studentProfiles.id, existing.id))
    .returning();

  if (!updated) {
    throw new AppError('Failed to update profile.', 500, 'UPDATE_FAILED');
  }

  return updated;
}

// ─── Get public profile ───────────────────────────────────────────────────────

export async function getPublicProfile(profileId: string): Promise<FullStudentProfile> {
  const [profile] = await db
    .select()
    .from(studentProfiles)
    .where(eq(studentProfiles.id, profileId))
    .limit(1);

  if (!profile) {
    throw new AppError('Student profile not found.', 404, 'PROFILE_NOT_FOUND');
  }

  const [education, experience] = await Promise.all([
    db.select().from(studentEducation).where(eq(studentEducation.studentId, profileId)),
    db.select().from(studentExperience).where(eq(studentExperience.studentId, profileId)),
  ]);

  return { profile, education, experience };
}

// ─── Education CRUD ───────────────────────────────────────────────────────────

export interface AddEducationInput {
  school: string;
  degree: string;
  major: string;
  startYear: number;
  endYear?: number;
  gpa?: string;
  activities?: string;
}

export async function addEducation(
  userId: string,
  input: AddEducationInput,
): Promise<StudentEducation> {
  const studentId = await requireStudentId(userId);

  const [row] = await db
    .insert(studentEducation)
    .values({ id: crypto.randomUUID(), studentId, ...input })
    .returning();

  if (!row) throw new AppError('Failed to add education entry.', 500, 'INSERT_FAILED');
  return row;
}

export async function deleteEducation(userId: string, educationId: string): Promise<void> {
  const studentId = await requireStudentId(userId);

  const [existing] = await db
    .select({ id: studentEducation.id })
    .from(studentEducation)
    .where(
      and(eq(studentEducation.id, educationId), eq(studentEducation.studentId, studentId)),
    )
    .limit(1);

  if (!existing) {
    throw new AppError('Education entry not found.', 404, 'NOT_FOUND');
  }

  await db.delete(studentEducation).where(eq(studentEducation.id, educationId));
}

// ─── Experience CRUD ──────────────────────────────────────────────────────────

export interface AddExperienceInput {
  company: string;
  role: string;
  startDate: string;
  endDate?: string;
  current?: boolean;
  description?: string;
}

export async function addExperience(
  userId: string,
  input: AddExperienceInput,
): Promise<StudentExperience> {
  const studentId = await requireStudentId(userId);

  const [row] = await db
    .insert(studentExperience)
    .values({ id: crypto.randomUUID(), studentId, ...input })
    .returning();

  if (!row) throw new AppError('Failed to add experience entry.', 500, 'INSERT_FAILED');
  return row;
}

export async function deleteExperience(userId: string, experienceId: string): Promise<void> {
  const studentId = await requireStudentId(userId);

  const [existing] = await db
    .select({ id: studentExperience.id })
    .from(studentExperience)
    .where(
      and(
        eq(studentExperience.id, experienceId),
        eq(studentExperience.studentId, studentId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new AppError('Experience entry not found.', 404, 'NOT_FOUND');
  }

  await db.delete(studentExperience).where(eq(studentExperience.id, experienceId));
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Resolves the student_profiles.id for a given users.id.
 * Throws 404 if the profile doesn't exist so callers don't need to check.
 */
async function requireStudentId(userId: string): Promise<string> {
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
