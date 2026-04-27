import {
  pgTable,
  text,
  boolean,
  timestamp,
  integer,
  numeric,
  pgEnum,
  jsonb,
  date,
} from 'drizzle-orm/pg-core';

// ─── Enums ────────────────────────────────────────────────────────────────────

export const userRoleEnum = pgEnum('user_role', ['student', 'professional', 'admin']);
export const industryEnum = pgEnum('industry', ['finance', 'tech', 'consulting', 'other']);
export const companyTierEnum = pgEnum('company_tier', [
  'bulge_bracket',
  'boutique',
  'faang',
  'startup',
  'other',
]);
export const connectionStatusEnum = pgEnum('connection_status', [
  'pending',
  'accepted',
  'declined',
]);
export const senderRoleEnum = pgEnum('sender_role', ['student', 'professional']);
export const chatStatusEnum = pgEnum('chat_status', [
  'proposed',
  'confirmed',
  'cancelled',
  'completed',
]);
export const atsTypeEnum = pgEnum('ats_type', ['workday', 'greenhouse', 'lever', 'other']);
export const applicationStatusEnum = pgEnum('application_status', [
  'saved',
  'applying',
  'submitted',
  'interviewing',
  'offered',
  'rejected',
]);

// ─── users ────────────────────────────────────────────────────────────────────

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  role: userRoleEnum('role').notNull().default('student'),
  verified: boolean('verified').notNull().default(false),
  verificationToken: text('verification_token'),
  verificationTokenExpiry: timestamp('verification_token_expiry'),
  resetToken: text('reset_token'),
  resetTokenExpiry: timestamp('reset_token_expiry'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// ─── student_profiles ─────────────────────────────────────────────────────────

export const studentProfiles = pgTable('student_profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  firstName: text('first_name'),
  lastName: text('last_name'),
  school: text('school'),
  degree: text('degree'),
  major: text('major'),
  gradYear: integer('grad_year'),
  gpa: numeric('gpa', { precision: 3, scale: 2 }),
  bio: text('bio'),
  headshotUrl: text('headshot_url'),
  resumeUrl: text('resume_url'),
  linkedinUrl: text('linkedin_url'),
  careerInterests: jsonb('career_interests').$type<string[]>().default([]),
  skills: jsonb('skills').$type<string[]>().default([]),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// ─── student_education ────────────────────────────────────────────────────────

export const studentEducation = pgTable('student_education', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => studentProfiles.id, { onDelete: 'cascade' }),
  school: text('school').notNull(),
  degree: text('degree').notNull(),
  major: text('major').notNull(),
  startYear: integer('start_year').notNull(),
  endYear: integer('end_year'),
  gpa: numeric('gpa', { precision: 3, scale: 2 }),
  activities: text('activities'),
});

// ─── student_experience ───────────────────────────────────────────────────────

export const studentExperience = pgTable('student_experience', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => studentProfiles.id, { onDelete: 'cascade' }),
  company: text('company').notNull(),
  role: text('role').notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date'),
  current: boolean('current').notNull().default(false),
  description: text('description'),
});

// ─── companies ────────────────────────────────────────────────────────────────

export const companies = pgTable('companies', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  industry: industryEnum('industry').notNull(),
  tier: companyTierEnum('tier').notNull(),
  website: text('website'),
  logoUrl: text('logo_url'),
  isPartner: boolean('is_partner').notNull().default(false),
});

// ─── professionals ────────────────────────────────────────────────────────────

export const professionals = pgTable('professionals', {
  id: text('id').primaryKey(),
  companyId: text('company_id')
    .notNull()
    .references(() => companies.id),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  role: text('role').notNull(),
  experienceYears: integer('experience_years').notNull(),
  verifiedEmail: text('verified_email'),
  alumniSchool: text('alumni_school'),
  alumniYear: integer('alumni_year'),
  headshotUrl: text('headshot_url'),
  bio: text('bio'),
  linkedinUrl: text('linkedin_url'),
  isVerified: boolean('is_verified').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// ─── connections ──────────────────────────────────────────────────────────────

export const connections = pgTable('connections', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => studentProfiles.id),
  professionalId: text('professional_id')
    .notNull()
    .references(() => professionals.id),
  status: connectionStatusEnum('status').notNull().default('pending'),
  introNote: text('intro_note'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// ─── messages ─────────────────────────────────────────────────────────────────

export const messages = pgTable('messages', {
  id: text('id').primaryKey(),
  connectionId: text('connection_id')
    .notNull()
    .references(() => connections.id),
  senderId: text('sender_id')
    .notNull()
    .references(() => users.id),
  senderRole: senderRoleEnum('sender_role').notNull(),
  body: text('body').notNull(),
  readAt: timestamp('read_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// ─── coffee_chats ─────────────────────────────────────────────────────────────

export const coffeeChats = pgTable('coffee_chats', {
  id: text('id').primaryKey(),
  connectionId: text('connection_id')
    .notNull()
    .references(() => connections.id),
  proposedTimes: jsonb('proposed_times').notNull(),
  confirmedTime: timestamp('confirmed_time'),
  status: chatStatusEnum('status').notNull().default('proposed'),
  googleEventId: text('google_event_id'),
  meetLink: text('meet_link'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// ─── job_postings ─────────────────────────────────────────────────────────────

export const jobPostings = pgTable('job_postings', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  title: text('title').notNull(),
  company: text('company').notNull(),
  url: text('url'),
  description: text('description').notNull(),
  atsType: atsTypeEnum('ats_type').notNull(),
  postedAt: date('posted_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// ─── resume_versions ──────────────────────────────────────────────────────────

// Declared before job_applications because job_applications references it
export const resumeVersions = pgTable('resume_versions', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  jobId: text('job_id').references(() => jobPostings.id),
  pdfUrl: text('pdf_url').notNull(),
  generatedAt: timestamp('generated_at').notNull().defaultNow(),
  isBase: boolean('is_base').notNull().default(false),
});

// ─── job_applications ─────────────────────────────────────────────────────────

export const jobApplications = pgTable('job_applications', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  jobPostingId: text('job_posting_id')
    .notNull()
    .references(() => jobPostings.id),
  status: applicationStatusEnum('status').notNull().default('saved'),
  matchScore: integer('match_score'),
  resumeVersionId: text('resume_version_id').references(() => resumeVersions.id),
  appliedAt: timestamp('applied_at'),
  notes: text('notes'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// ─── Inferred types ───────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type StudentProfile = typeof studentProfiles.$inferSelect;
export type NewStudentProfile = typeof studentProfiles.$inferInsert;
export type StudentEducation = typeof studentEducation.$inferSelect;
export type NewStudentEducation = typeof studentEducation.$inferInsert;
export type StudentExperience = typeof studentExperience.$inferSelect;
export type NewStudentExperience = typeof studentExperience.$inferInsert;
export type Company = typeof companies.$inferSelect;
export type NewCompany = typeof companies.$inferInsert;
export type Professional = typeof professionals.$inferSelect;
export type NewProfessional = typeof professionals.$inferInsert;
export type Connection = typeof connections.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type CoffeeChat = typeof coffeeChats.$inferSelect;
export type JobPosting = typeof jobPostings.$inferSelect;
export type JobApplication = typeof jobApplications.$inferSelect;
export type ResumeVersion = typeof resumeVersions.$inferSelect;
