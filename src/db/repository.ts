import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  applicationLogs,
  applications,
  coverLetters,
  jobMatches,
  jobs,
  resumeAnalyses,
  resumes,
  skills,
  userProfiles,
  userSkills,
  users,
  type AnalysisCheckItem,
  type AnalysisSuggestionItem,
  type GrammarIssueItem,
  type MatchExplanationData,
  type ParsedResumeData,
} from './schema.ts';
import { SAMPLE_SEED_JOBS } from '../utils/seedData.ts';

function wrapDbError(label: string, error: unknown): never {
  console.error(`Database error (${label}):`, error);
  throw new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function getOrCreateUser(uid: string, email: string, name: string) {
  try {
    const safeName = name.trim() || email.split('@')[0] || 'Candidate';
    const [row] = await db
      .insert(users)
      .values({ uid, email, name: safeName })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    await db
      .insert(userProfiles)
      .values({
        userId: row.id,
        phone: '',
        location: '',
        experienceYears: 0,
        preferredRoles: [],
        workTypePreference: 'Any',
        summary: '',
      })
      .onConflictDoNothing({ target: userProfiles.userId });

    return row;
  } catch (error) {
    wrapDbError('getOrCreateUser', error);
  }
}

export async function ensureSeedJobs() {
  try {
    const existing = await db.select({ id: jobs.id }).from(jobs).limit(1);
    if (existing.length > 0) return;

    for (const job of SAMPLE_SEED_JOBS) {
      await db
        .insert(jobs)
        .values({
          ...job,
          isActive: true,
        })
        .onConflictDoNothing({ target: jobs.externalJobId });
    }
  } catch (error) {
    wrapDbError('ensureSeedJobs', error);
  }
}

export async function listActiveJobs() {
  try {
    await ensureSeedJobs();
    return await db
      .select()
      .from(jobs)
      .where(eq(jobs.isActive, true))
      .orderBy(desc(jobs.createdAt));
  } catch (error) {
    wrapDbError('listActiveJobs', error);
  }
}

export async function createJobPosting(input: {
  source: string;
  externalJobId: string;
  title: string;
  company: string;
  location: string;
  workType: string;
  experienceLevel: string;
  minYears: number;
  salaryRange: string;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
  jobUrl: string;
  submissionChannel: 'authorized_api' | 'assisted_portal';
}) {
  try {
    const [row] = await db.insert(jobs).values({ ...input, isActive: true }).returning();
    return row;
  } catch (error) {
    wrapDbError('createJobPosting', error);
  }
}

export async function getUserProfile(userId: number) {
  try {
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId));
    return profile ?? null;
  } catch (error) {
    wrapDbError('getUserProfile', error);
  }
}

export async function updateUserProfile(
  userId: number,
  data: {
    name?: string;
    phone: string;
    location: string;
    experienceYears: number;
    preferredRoles: string[];
    workTypePreference: string;
    summary: string;
  },
) {
  try {
    if (data.name && data.name.trim()) {
      await db.update(users).set({ name: data.name.trim() }).where(eq(users.id, userId));
    }
    const [updated] = await db
      .insert(userProfiles)
      .values({
        userId,
        phone: data.phone,
        location: data.location,
        experienceYears: data.experienceYears,
        preferredRoles: data.preferredRoles,
        workTypePreference: data.workTypePreference,
        summary: data.summary,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          phone: data.phone,
          location: data.location,
          experienceYears: data.experienceYears,
          preferredRoles: data.preferredRoles,
          workTypePreference: data.workTypePreference,
          summary: data.summary,
          updatedAt: new Date(),
        },
      })
      .returning();
    return updated;
  } catch (error) {
    wrapDbError('updateUserProfile', error);
  }
}

export async function syncUserSkills(userId: number, skillNames: string[]) {
  try {
    const cleanNames = Array.from(
      new Set(skillNames.map((s) => s.trim()).filter((s) => s.length >= 2 && s.length <= 60)),
    ).slice(0, 40);
    if (cleanNames.length === 0) return;

    for (const skillName of cleanNames) {
      await db.insert(skills).values({ skillName }).onConflictDoNothing({ target: skills.skillName });
    }
    const skillRows = await db
      .select()
      .from(skills)
      .where(inArray(skills.skillName, cleanNames));

    for (const s of skillRows) {
      await db
        .insert(userSkills)
        .values({ userId, skillId: s.id, proficiency: 'Verified', evidence: 'Resume' })
        .onConflictDoNothing();
    }
  } catch (error) {
    wrapDbError('syncUserSkills', error);
  }
}

export async function listUserResumes(userId: number) {
  try {
    return await db
      .select()
      .from(resumes)
      .where(eq(resumes.userId, userId))
      .orderBy(desc(resumes.updatedAt));
  } catch (error) {
    wrapDbError('listUserResumes', error);
  }
}

export async function createResumeRecord(
  userId: number,
  input: {
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    extractedText: string;
    parsedData: ParsedResumeData;
    selectedTemplate?: string;
  },
) {
  try {
    await db.update(resumes).set({ isPrimary: false }).where(eq(resumes.userId, userId));
    const [row] = await db
      .insert(resumes)
      .values({
        userId,
        fileName: input.fileName,
        mimeType: input.mimeType,
        fileSizeBytes: input.fileSizeBytes,
        extractedText: input.extractedText,
        parsedData: input.parsedData,
        selectedTemplate: input.selectedTemplate || 'classic',
        isPrimary: true,
        updatedAt: new Date(),
      })
      .returning();
    await syncUserSkills(userId, input.parsedData.skills || []);
    return row;
  } catch (error) {
    wrapDbError('createResumeRecord', error);
  }
}

export async function updateResumeRecord(
  userId: number,
  resumeId: number,
  input: {
    parsedData: ParsedResumeData;
    extractedText?: string;
    selectedTemplate?: string;
    isPrimary?: boolean;
  },
) {
  try {
    if (input.isPrimary) {
      await db.update(resumes).set({ isPrimary: false }).where(eq(resumes.userId, userId));
    }
    const [row] = await db
      .update(resumes)
      .set({
        parsedData: input.parsedData,
        ...(input.extractedText !== undefined ? { extractedText: input.extractedText } : {}),
        ...(input.selectedTemplate ? { selectedTemplate: input.selectedTemplate } : {}),
        ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)))
      .returning();
    if (row) {
      await syncUserSkills(userId, input.parsedData.skills || []);
    }
    return row ?? null;
  } catch (error) {
    wrapDbError('updateResumeRecord', error);
  }
}

export async function deleteResumeRecord(userId: number, resumeId: number) {
  try {
    const [deleted] = await db
      .delete(resumes)
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)))
      .returning({ id: resumes.id });
    return Boolean(deleted);
  } catch (error) {
    wrapDbError('deleteResumeRecord', error);
  }
}

export async function saveResumeAnalysis(input: {
  resumeId: number;
  targetJobId?: number | null;
  analysisType: 'general' | 'ats';
  score: number;
  checks: AnalysisCheckItem[];
  suggestions: AnalysisSuggestionItem[];
  grammarIssues: GrammarIssueItem[];
  missingSections: string[];
  formattingConcerns: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
}) {
  try {
    const [row] = await db
      .insert(resumeAnalyses)
      .values({
        resumeId: input.resumeId,
        targetJobId: input.targetJobId ?? null,
        analysisType: input.analysisType,
        score: input.score,
        checks: input.checks,
        suggestions: input.suggestions,
        grammarIssues: input.grammarIssues,
        missingSections: input.missingSections,
        formattingConcerns: input.formattingConcerns,
        matchedKeywords: input.matchedKeywords,
        missingKeywords: input.missingKeywords,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('saveResumeAnalysis', error);
  }
}

export async function listAnalysesForUser(userId: number) {
  try {
    return await db
      .select({
        id: resumeAnalyses.id,
        resumeId: resumeAnalyses.resumeId,
        targetJobId: resumeAnalyses.targetJobId,
        analysisType: resumeAnalyses.analysisType,
        score: resumeAnalyses.score,
        checks: resumeAnalyses.checks,
        suggestions: resumeAnalyses.suggestions,
        grammarIssues: resumeAnalyses.grammarIssues,
        missingSections: resumeAnalyses.missingSections,
        formattingConcerns: resumeAnalyses.formattingConcerns,
        matchedKeywords: resumeAnalyses.matchedKeywords,
        missingKeywords: resumeAnalyses.missingKeywords,
        createdAt: resumeAnalyses.createdAt,
      })
      .from(resumeAnalyses)
      .innerJoin(resumes, eq(resumeAnalyses.resumeId, resumes.id))
      .where(eq(resumes.userId, userId))
      .orderBy(desc(resumeAnalyses.createdAt))
      .limit(20);
  } catch (error) {
    wrapDbError('listAnalysesForUser', error);
  }
}

export async function upsertJobMatch(
  userId: number,
  data: {
    jobId: number;
    matchScore: number;
    matchedSkills: string[];
    missingSkills: string[];
    explanation: MatchExplanationData;
  },
) {
  try {
    await db
      .insert(jobMatches)
      .values({ userId, ...data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [jobMatches.userId, jobMatches.jobId],
        set: {
          matchScore: data.matchScore,
          matchedSkills: data.matchedSkills,
          missingSkills: data.missingSkills,
          explanation: data.explanation,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    wrapDbError('upsertJobMatch', error);
  }
}

export async function listCoverLetters(userId: number) {
  try {
    return await db
      .select()
      .from(coverLetters)
      .where(eq(coverLetters.userId, userId))
      .orderBy(desc(coverLetters.updatedAt));
  } catch (error) {
    wrapDbError('listCoverLetters', error);
  }
}

export async function createCoverLetter(
  userId: number,
  data: {
    jobId?: number | null;
    resumeId?: number | null;
    title: string;
    content: string;
    isApproved?: boolean;
  },
) {
  try {
    const [row] = await db
      .insert(coverLetters)
      .values({
        userId,
        jobId: data.jobId ?? null,
        resumeId: data.resumeId ?? null,
        title: data.title,
        content: data.content,
        isApproved: Boolean(data.isApproved),
        updatedAt: new Date(),
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createCoverLetter', error);
  }
}

export async function updateCoverLetter(
  userId: number,
  id: number,
  data: { title?: string; content: string; isApproved: boolean },
) {
  try {
    const [row] = await db
      .update(coverLetters)
      .set({
        ...(data.title ? { title: data.title } : {}),
        content: data.content,
        isApproved: data.isApproved,
        updatedAt: new Date(),
      })
      .where(and(eq(coverLetters.id, id), eq(coverLetters.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('updateCoverLetter', error);
  }
}

export async function deleteCoverLetter(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(coverLetters)
      .where(and(eq(coverLetters.id, id), eq(coverLetters.userId, userId)))
      .returning({ id: coverLetters.id });
    return Boolean(row);
  } catch (error) {
    wrapDbError('deleteCoverLetter', error);
  }
}

export async function listApplicationsWithLogs(userId: number) {
  try {
    const apps = await db
      .select({
        id: applications.id,
        jobId: applications.jobId,
        resumeId: applications.resumeId,
        coverLetterId: applications.coverLetterId,
        status: applications.status,
        submissionChannel: applications.submissionChannel,
        userApproved: applications.userApproved,
        notes: applications.notes,
        submittedAt: applications.submittedAt,
        createdAt: applications.createdAt,
        updatedAt: applications.updatedAt,
        jobTitle: jobs.title,
        company: jobs.company,
        location: jobs.location,
        workType: jobs.workType,
        jobUrl: jobs.jobUrl,
        source: jobs.source,
      })
      .from(applications)
      .innerJoin(jobs, eq(applications.jobId, jobs.id))
      .where(eq(applications.userId, userId))
      .orderBy(desc(applications.updatedAt));

    if (apps.length === 0) return [];
    const appIds = apps.map((a) => a.id);
    const logs = await db
      .select()
      .from(applicationLogs)
      .where(inArray(applicationLogs.applicationId, appIds))
      .orderBy(desc(applicationLogs.createdAt));

    const logsByApp = new Map<number, typeof logs>();
    for (const log of logs) {
      const list = logsByApp.get(log.applicationId) ?? [];
      list.push(log);
      logsByApp.set(log.applicationId, list);
    }

    return apps.map((a) => ({
      ...a,
      logs: logsByApp.get(a.id) ?? [],
    }));
  } catch (error) {
    wrapDbError('listApplicationsWithLogs', error);
  }
}

export async function createApplication(
  userId: number,
  data: {
    jobId: number;
    resumeId?: number | null;
    coverLetterId?: number | null;
    status: string;
    submissionChannel: string;
    userApproved: boolean;
    notes: string;
  },
) {
  try {
    const submittedAt = data.status === 'Submitted' && data.userApproved ? new Date() : null;
    const [row] = await db
      .insert(applications)
      .values({
        userId,
        jobId: data.jobId,
        resumeId: data.resumeId ?? null,
        coverLetterId: data.coverLetterId ?? null,
        status: data.status,
        submissionChannel: data.submissionChannel,
        userApproved: data.userApproved,
        notes: data.notes,
        submittedAt,
        updatedAt: new Date(),
      })
      .returning();

    await db.insert(applicationLogs).values({
      applicationId: row.id,
      event: data.status === 'Submitted' ? 'Application Submitted' : `Created as ${data.status}`,
      details:
        data.status === 'Submitted'
          ? data.submissionChannel === 'authorized_api'
            ? 'Candidate approved and submitted via authorized partner integration.'
            : 'Candidate approved assisted portal package and recorded submission.'
          : data.notes || 'Application draft prepared for review.',
    });
    return row;
  } catch (error) {
    wrapDbError('createApplication', error);
  }
}

export async function updateApplication(
  userId: number,
  id: number,
  data: {
    status?: string;
    notes?: string;
    userApproved?: boolean;
  },
) {
  try {
    const [existing] = await db
      .select()
      .from(applications)
      .where(and(eq(applications.id, id), eq(applications.userId, userId)));
    if (!existing) return null;

    const nextStatus = data.status ?? existing.status;
    const nextApproved = data.userApproved ?? existing.userApproved;
    const submittedAt =
      nextStatus === 'Submitted' && nextApproved && !existing.submittedAt
        ? new Date()
        : existing.submittedAt;

    const [updated] = await db
      .update(applications)
      .set({
        status: nextStatus,
        notes: data.notes ?? existing.notes,
        userApproved: nextApproved,
        submittedAt,
        updatedAt: new Date(),
      })
      .where(and(eq(applications.id, id), eq(applications.userId, userId)))
      .returning();

    if (data.status && data.status !== existing.status) {
      await db.insert(applicationLogs).values({
        applicationId: id,
        event: `Status changed to ${data.status}`,
        details: data.notes || `Updated from ${existing.status} to ${data.status}.`,
      });
    } else if (data.notes !== undefined && data.notes !== existing.notes) {
      await db.insert(applicationLogs).values({
        applicationId: id,
        event: 'Notes updated',
        details: data.notes || 'Cleared notes.',
      });
    }
    return updated;
  } catch (error) {
    wrapDbError('updateApplication', error);
  }
}

export async function deleteApplication(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(applications)
      .where(and(eq(applications.id, id), eq(applications.userId, userId)))
      .returning({ id: applications.id });
    return Boolean(row);
  } catch (error) {
    wrapDbError('deleteApplication', error);
  }
}

export async function deleteAllUserData(userId: number) {
  try {
    await db.delete(users).where(eq(users.id, userId));
  } catch (error) {
    wrapDbError('deleteAllUserData', error);
  }
}
