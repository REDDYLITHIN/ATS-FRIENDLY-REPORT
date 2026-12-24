import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface ResumeExperienceItem {
  role: string;
  company: string;
  location: string;
  dates: string;
  bullets: string[];
}

export interface ResumeEducationItem {
  degree: string;
  institution: string;
  year: string;
  details: string;
}

export interface ResumeProjectItem {
  name: string;
  stack: string;
  link: string;
  description: string;
}

export interface ParsedResumeData {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  portfolio: string;
  summary: string;
  skills: string[];
  experience: ResumeExperienceItem[];
  education: ResumeEducationItem[];
  projects: ResumeProjectItem[];
}

export interface AnalysisCheckItem {
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface AnalysisSuggestionItem {
  id: string;
  section: string;
  original: string;
  suggested: string;
  reason: string;
  accepted?: boolean;
}

export interface GrammarIssueItem {
  issue: string;
  location: string;
  fix: string;
}

export interface MatchExplanationData {
  skillScore: number;
  experienceScore: number;
  locationScore: number;
  educationScore: number;
  notes: string[];
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  role: text('role').notNull().default('user'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  phone: text('phone').notNull().default(''),
  location: text('location').notNull().default(''),
  experienceYears: integer('experience_years').notNull().default(0),
  preferredRoles: jsonb('preferred_roles').$type<string[]>().notNull().default([]),
  workTypePreference: text('work_type_preference').notNull().default('Any'),
  summary: text('summary').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const resumes = pgTable('resumes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull().default('text/plain'),
  fileSizeBytes: integer('file_size_bytes').notNull().default(0),
  extractedText: text('extracted_text').notNull().default(''),
  parsedData: jsonb('parsed_data').$type<ParsedResumeData>().notNull(),
  selectedTemplate: text('selected_template').notNull().default('classic'),
  isPrimary: boolean('is_primary').notNull().default(true),
  uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const jobs = pgTable('jobs', {
  id: serial('id').primaryKey(),
  source: text('source').notNull(),
  externalJobId: text('external_job_id').notNull().unique(),
  title: text('title').notNull(),
  company: text('company').notNull(),
  location: text('location').notNull(),
  workType: text('work_type').notNull().default('Hybrid'),
  experienceLevel: text('experience_level').notNull().default('Mid-level'),
  minYears: integer('min_years').notNull().default(1),
  salaryRange: text('salary_range').notNull().default('Competitive'),
  description: text('description').notNull(),
  requiredSkills: jsonb('required_skills').$type<string[]>().notNull().default([]),
  preferredSkills: jsonb('preferred_skills').$type<string[]>().notNull().default([]),
  jobUrl: text('job_url').notNull(),
  submissionChannel: text('submission_channel').notNull().default('assisted_portal'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const resumeAnalyses = pgTable('resume_analyses', {
  id: serial('id').primaryKey(),
  resumeId: integer('resume_id')
    .references(() => resumes.id, { onDelete: 'cascade' })
    .notNull(),
  targetJobId: integer('target_job_id').references(() => jobs.id, { onDelete: 'set null' }),
  analysisType: text('analysis_type').notNull().default('general'),
  checks: jsonb('checks').$type<AnalysisCheckItem[]>().notNull().default([]),
  score: integer('score').notNull().default(0),
  suggestions: jsonb('suggestions').$type<AnalysisSuggestionItem[]>().notNull().default([]),
  grammarIssues: jsonb('grammar_issues').$type<GrammarIssueItem[]>().notNull().default([]),
  missingSections: jsonb('missing_sections').$type<string[]>().notNull().default([]),
  formattingConcerns: jsonb('formatting_concerns').$type<string[]>().notNull().default([]),
  matchedKeywords: jsonb('matched_keywords').$type<string[]>().notNull().default([]),
  missingKeywords: jsonb('missing_keywords').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const skills = pgTable('skills', {
  id: serial('id').primaryKey(),
  skillName: text('skill_name').notNull().unique(),
});

export const userSkills = pgTable(
  'user_skills',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    skillId: integer('skill_id')
      .references(() => skills.id, { onDelete: 'cascade' })
      .notNull(),
    proficiency: text('proficiency').notNull().default('Intermediate'),
    evidence: text('evidence').notNull().default('Resume'),
  },
  (table) => [uniqueIndex('user_skill_unique_idx').on(table.userId, table.skillId)],
);

export const jobMatches = pgTable(
  'job_matches',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    jobId: integer('job_id')
      .references(() => jobs.id, { onDelete: 'cascade' })
      .notNull(),
    matchScore: integer('match_score').notNull().default(0),
    matchedSkills: jsonb('matched_skills').$type<string[]>().notNull().default([]),
    missingSkills: jsonb('missing_skills').$type<string[]>().notNull().default([]),
    explanation: jsonb('explanation').$type<MatchExplanationData>().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('job_match_unique_idx').on(table.userId, table.jobId)],
);

export const coverLetters = pgTable('cover_letters', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  jobId: integer('job_id').references(() => jobs.id, { onDelete: 'set null' }),
  resumeId: integer('resume_id').references(() => resumes.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  content: text('content').notNull(),
  isApproved: boolean('is_approved').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const applications = pgTable('applications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  jobId: integer('job_id')
    .references(() => jobs.id, { onDelete: 'cascade' })
    .notNull(),
  resumeId: integer('resume_id').references(() => resumes.id, { onDelete: 'set null' }),
  coverLetterId: integer('cover_letter_id').references(() => coverLetters.id, {
    onDelete: 'set null',
  }),
  status: text('status').notNull().default('Draft'),
  submissionChannel: text('submission_channel').notNull().default('assisted_portal'),
  userApproved: boolean('user_approved').notNull().default(false),
  notes: text('notes').notNull().default(''),
  submittedAt: timestamp('submitted_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const applicationLogs = pgTable('application_logs', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .references(() => applications.id, { onDelete: 'cascade' })
    .notNull(),
  event: text('event').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(userProfiles, { fields: [users.id], references: [userProfiles.userId] }),
  resumes: many(resumes),
  coverLetters: many(coverLetters),
  applications: many(applications),
  matches: many(jobMatches),
}));

export const resumesRelations = relations(resumes, ({ one, many }) => ({
  user: one(users, { fields: [resumes.userId], references: [users.id] }),
  analyses: many(resumeAnalyses),
}));

export const applicationsRelations = relations(applications, ({ one, many }) => ({
  user: one(users, { fields: [applications.userId], references: [users.id] }),
  job: one(jobs, { fields: [applications.jobId], references: [jobs.id] }),
  resume: one(resumes, { fields: [applications.resumeId], references: [resumes.id] }),
  coverLetter: one(coverLetters, {
    fields: [applications.coverLetterId],
    references: [coverLetters.id],
  }),
  logs: many(applicationLogs),
}));

export const applicationLogsRelations = relations(applicationLogs, ({ one }) => ({
  application: one(applications, {
    fields: [applicationLogs.applicationId],
    references: [applications.id],
  }),
}));
