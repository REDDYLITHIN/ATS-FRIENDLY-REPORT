import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createApplication,
  createCoverLetter,
  createJobPosting,
  createResumeRecord,
  deleteAllUserData,
  deleteApplication,
  deleteCoverLetter,
  deleteResumeRecord,
  getOrCreateUser,
  getUserProfile,
  listActiveJobs,
  listAnalysesForUser,
  listApplicationsWithLogs,
  listCoverLetters,
  listUserResumes,
  saveResumeAnalysis,
  updateApplication,
  updateCoverLetter,
  updateResumeRecord,
  updateUserProfile,
  upsertJobMatch,
} from './src/db/repository.ts';
import {
  analyzeResumeWithAi,
  generateCoverLetterWithAi,
  generateSkillGapPlan,
  parseResumeWithAi,
} from './src/lib/gemini.ts';
import {
  calculateJobMatch,
  runDeterministicAtsCheck,
} from './src/utils/matching.ts';
import { parseResumeTextLocally } from './src/utils/resumeParser.ts';
import { APPLICATION_STATUSES, isIndiaLocation } from './src/utils/seedData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const parsedResumeSchema = z.object({
  fullName: z.string().min(1).max(160),
  headline: z.string().max(180).default(''),
  email: z.string().max(160).default(''),
  phone: z.string().max(60).default(''),
  location: z.string().max(160).default(''),
  linkedin: z.string().max(260).default(''),
  portfolio: z.string().max(260).default(''),
  summary: z.string().max(2500).default(''),
  skills: z.array(z.string().max(80)).max(60).default([]),
  experience: z
    .array(
      z.object({
        role: z.string().max(160),
        company: z.string().max(160),
        location: z.string().max(120).default(''),
        dates: z.string().max(80).default(''),
        bullets: z.array(z.string().max(500)).max(20).default([]),
      }),
    )
    .max(20)
    .default([]),
  education: z
    .array(
      z.object({
        degree: z.string().max(200),
        institution: z.string().max(200),
        year: z.string().max(40).default(''),
        details: z.string().max(300).default(''),
      }),
    )
    .max(10)
    .default([]),
  projects: z
    .array(
      z.object({
        name: z.string().max(160),
        stack: z.string().max(200).default(''),
        link: z.string().max(260).default(''),
        description: z.string().max(800).default(''),
      }),
    )
    .max(15)
    .default([]),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.pdf', '.docx', '.txt'];
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOCX, and TXT resume files up to 5 MB are accepted.'));
    }
  },
});

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

async function extractTextFromUpload(buffer: Buffer, originalName: string): Promise<string> {
  const ext = path.extname(originalName).toLowerCase();
  if (ext === '.pdf') {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    return (typeof result.text === 'string' ? result.text : '').trim();
  }
  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || '').trim();
  }
  return buffer.toString('utf8').trim();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Public health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Public seeded job listings from PostgreSQL
  app.get('/api/jobs', async (_req: Request, res: Response) => {
    try {
      const rows = await listActiveJobs();
      res.json({ jobs: rows });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to load job listings.') });
    }
  });

  // Bootstrap authenticated user workspace
  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || '';
      const name = req.user!.name || email.split('@')[0] || 'Candidate';
      const user = await getOrCreateUser(uid, email, name);
      const [profile, userResumes, analyses, jobRows, letters, apps] = await Promise.all([
        getUserProfile(user.id),
        listUserResumes(user.id),
        listAnalysesForUser(user.id),
        listActiveJobs(),
        listCoverLetters(user.id),
        listApplicationsWithLogs(user.id),
      ]);
      res.json({
        user,
        profile,
        resumes: userResumes,
        analyses,
        jobs: jobRows,
        coverLetters: letters,
        applications: apps,
      });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to load workspace data.') });
    }
  });

  // Update user profile
  app.put('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      name: z.string().min(1).max(120).optional(),
      phone: z.string().max(60).default(''),
      location: z.string().max(160).default(''),
      experienceYears: z.number().int().min(0).max(60).default(0),
      preferredRoles: z.array(z.string().max(80)).max(15).default([]),
      workTypePreference: z.enum(['Any', 'Remote', 'Hybrid', 'Onsite']).default('Any'),
      summary: z.string().max(1500).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check your profile fields and try again.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      const profile = await updateUserProfile(user.id, parsed.data);
      res.json({ profile });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to save profile.') });
    }
  });

  // Parse uploaded PDF / DOCX / TXT file (works for signed-in users and live preview)
  app.post(
    '/api/resumes/parse-upload',
    optionalAuth,
    (req: Request, res: Response, next) => {
      upload.single('file')(req, res, (err: unknown) => {
        if (err) {
          res.status(400).json({ error: errorMessage(err, 'Invalid file upload.') });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Please select a PDF, DOCX, or TXT resume file.' });
        return;
      }
      try {
        const extractedText = await extractTextFromUpload(req.file.buffer, req.file.originalname);
        if (!extractedText || extractedText.length < 25) {
          res.status(400).json({
            error: 'Could not extract readable text from this file. Try a text-based PDF, DOCX, or TXT resume.',
          });
          return;
        }

        let parsedData = parseResumeTextLocally(extractedText, req.user?.name || '');
        let usedAi = false;
        if (process.env.GEMINI_API_KEY) {
          try {
            parsedData = await parseResumeWithAi(extractedText);
            usedAi = true;
          } catch (aiErr) {
            console.error('AI resume extraction failed, using structural parser:', aiErr);
          }
        }

        let savedResume = null;
        if (req.user) {
          const user = await getOrCreateUser(
            req.user.uid,
            req.user.email || '',
            req.user.name || '',
          );
          savedResume = await createResumeRecord(user.id, {
            fileName: path.basename(req.file.originalname),
            mimeType: req.file.mimetype || 'application/octet-stream',
            fileSizeBytes: req.file.size,
            extractedText,
            parsedData,
          });
        }

        res.json({
          fileName: path.basename(req.file.originalname),
          fileSizeBytes: req.file.size,
          extractedText,
          parsedData,
          usedAi,
          resume: savedResume,
        });
      } catch (err) {
        res.status(500).json({ error: errorMessage(err, 'Failed to parse resume file.') });
      }
    },
  );

  // Save a new parsed resume (from pasted text or editor)
  app.post('/api/resumes', requireAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      fileName: z.string().min(1).max(200),
      extractedText: z.string().max(40000).default(''),
      parsedData: parsedResumeSchema,
      selectedTemplate: z.enum(['classic', 'modern']).default('classic'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid resume data.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      const resume = await createResumeRecord(user.id, {
        fileName: parsed.data.fileName,
        mimeType: 'text/plain',
        fileSizeBytes: Buffer.byteLength(parsed.data.extractedText || '', 'utf8'),
        extractedText: parsed.data.extractedText,
        parsedData: parsed.data.parsedData,
        selectedTemplate: parsed.data.selectedTemplate,
      });
      res.status(201).json({ resume });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to save resume.') });
    }
  });

  // Update existing resume
  app.put('/api/resumes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid resume ID.' });
      return;
    }
    const schema = z.object({
      parsedData: parsedResumeSchema,
      extractedText: z.string().max(40000).optional(),
      selectedTemplate: z.enum(['classic', 'modern']).optional(),
      isPrimary: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid resume update payload.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      const updated = await updateResumeRecord(user.id, id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Resume not found.' });
        return;
      }
      res.json({ resume: updated });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to update resume.') });
    }
  });

  // Delete resume
  app.delete('/api/resumes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid resume ID.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      const deleted = await deleteResumeRecord(user.id, id);
      if (!deleted) {
        res.status(404).json({ error: 'Resume not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to delete resume.') });
    }
  });

  // AI Resume Analyzer (real Gemini Interactions API)
  app.post('/api/ai/analyze-resume', optionalAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      resume: parsedResumeSchema,
      resumeId: z.number().int().positive().nullable().optional(),
      targetJobId: z.number().int().positive().nullable().optional(),
      targetJobDescription: z.string().max(8000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide valid resume content to analyze.' });
      return;
    }
    try {
      const report = await analyzeResumeWithAi(parsed.data.resume, parsed.data.targetJobDescription);
      let savedRecord = null;
      if (req.user && parsed.data.resumeId) {
        savedRecord = await saveResumeAnalysis({
          resumeId: parsed.data.resumeId,
          targetJobId: parsed.data.targetJobId ?? null,
          analysisType: 'general',
          score: Math.max(0, Math.min(100, report.score)),
          checks: report.checks,
          suggestions: report.suggestions.map((s) => ({ ...s, accepted: false })),
          grammarIssues: report.grammarIssues,
          missingSections: report.missingSections,
          formattingConcerns: report.formattingConcerns,
          matchedKeywords: [],
          missingKeywords: [],
        });
      }
      res.json({ report, analysis: savedRecord });
    } catch (err) {
      console.error('Resume AI analysis failed:', err);
      res.status(502).json({ error: errorMessage(err, 'AI resume analysis failed. Please try again.') });
    }
  });

  // ATS Compatibility Check (deterministic rules + optional AI insights)
  app.post('/api/ai/ats-check', optionalAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      resume: parsedResumeSchema,
      rawText: z.string().max(40000).default(''),
      jobDescription: z.string().max(10000).default(''),
      requiredSkills: z.array(z.string().max(80)).max(30).default([]),
      resumeId: z.number().int().positive().nullable().optional(),
      targetJobId: z.number().int().positive().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid ATS check request.' });
      return;
    }
    try {
      const result = runDeterministicAtsCheck(
        parsed.data.resume,
        parsed.data.rawText,
        parsed.data.jobDescription,
        parsed.data.requiredSkills,
      );
      if (req.user && parsed.data.resumeId) {
        await saveResumeAnalysis({
          resumeId: parsed.data.resumeId,
          targetJobId: parsed.data.targetJobId ?? null,
          analysisType: 'ats',
          score: result.score,
          checks: result.checks,
          suggestions: [],
          grammarIssues: [],
          missingSections: [],
          formattingConcerns: [],
          matchedKeywords: result.matchedKeywords,
          missingKeywords: result.missingKeywords,
        });
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to run ATS compatibility check.') });
    }
  });

  // AI Skill Gap Analyzer
  app.post('/api/ai/skill-gap', optionalAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      candidateSkills: z.array(z.string().max(80)).max(60),
      missingSkills: z.array(z.string().max(80)).max(30),
      targetRole: z.string().min(1).max(160),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide candidate skills, missing skills, and target role.' });
      return;
    }
    if (parsed.data.missingSkills.length === 0) {
      res.json({
        overview: 'Your listed skills cover every core requirement extracted for this role.',
        learningTopics: [],
        portfolioProjects: [],
      });
      return;
    }
    try {
      const plan = await generateSkillGapPlan(
        parsed.data.candidateSkills,
        parsed.data.missingSkills,
        parsed.data.targetRole,
      );
      res.json(plan);
    } catch (err) {
      console.error('Skill gap AI call failed:', err);
      res.status(502).json({ error: errorMessage(err, 'Unable to generate skill gap roadmap.') });
    }
  });

  // AI Cover Letter Generator
  app.post('/api/ai/cover-letter', optionalAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      resume: parsedResumeSchema,
      jobTitle: z.string().min(1).max(180),
      company: z.string().min(1).max(180),
      jobDescription: z.string().min(10).max(8000),
      tone: z.enum(['concise', 'warm', 'direct']).default('concise'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Select a job listing and ensure your resume details are loaded.' });
      return;
    }
    try {
      const content = await generateCoverLetterWithAi(
        parsed.data.resume,
        parsed.data.jobTitle,
        parsed.data.company,
        parsed.data.jobDescription,
        parsed.data.tone,
      );
      res.json({ content });
    } catch (err) {
      console.error('Cover letter AI call failed:', err);
      res.status(502).json({ error: errorMessage(err, 'Failed to generate cover letter.') });
    }
  });

  // Import a job posting into PostgreSQL
  app.post('/api/jobs', requireAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      source: z.string().min(1).max(120).default('Manual Portal Import'),
      title: z.string().min(2).max(180),
      company: z.string().min(1).max(180),
      location: z.string().min(1).max(160),
      workType: z.enum(['Remote', 'Hybrid', 'Onsite']).default('Hybrid'),
      experienceLevel: z.string().max(80).default('Mid-level'),
      minYears: z.number().int().min(0).max(30).default(2),
      salaryRange: z.string().max(100).default('Not listed'),
      description: z.string().min(20).max(10000),
      requiredSkills: z.array(z.string().max(60)).max(25).default([]),
      preferredSkills: z.array(z.string().max(60)).max(25).default([]),
      jobUrl: z.string().url().max(500),
      submissionChannel: z.enum(['authorized_api', 'assisted_portal']).default('assisted_portal'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Check required job fields (including a valid http/https job URL).' });
      return;
    }
    if (!isIndiaLocation(parsed.data.location)) {
      res.status(400).json({
        error: 'Only India-based job locations are allowed (e.g., Bengaluru, Hyderabad, Pune, Chennai, Mumbai, Gurugram, Noida, or Remote (India)).',
      });
      return;
    }
    try {
      const externalJobId = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const job = await createJobPosting({ ...parsed.data, externalJobId });
      res.status(201).json({ job });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to import job posting.') });
    }
  });

  // Persist match calculations for signed-in user
  app.post('/api/matches/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      resume: parsedResumeSchema,
      experienceYears: z.number().int().min(0).max(60).default(0),
      location: z.string().max(160).default(''),
      workTypePreference: z.string().max(40).default('Any'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid match sync payload.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      const jobRows = await listActiveJobs();
      const matches = [];
      for (const job of jobRows) {
        const result = calculateJobMatch(
          parsed.data.resume,
          parsed.data.experienceYears,
          parsed.data.location,
          parsed.data.workTypePreference,
          job,
        );
        await upsertJobMatch(user.id, result);
        matches.push(result);
      }
      res.json({ matches });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to sync job matches.') });
    }
  });

  // Cover letters CRUD
  app.post('/api/cover-letters', requireAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      jobId: z.number().int().positive().nullable().optional(),
      resumeId: z.number().int().positive().nullable().optional(),
      title: z.string().min(1).max(200),
      content: z.string().min(10).max(12000),
      isApproved: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Cover letter title and content are required.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      const letter = await createCoverLetter(user.id, parsed.data);
      res.status(201).json({ coverLetter: letter });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to save cover letter.') });
    }
  });

  app.put('/api/cover-letters/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    const schema = z.object({
      title: z.string().min(1).max(200).optional(),
      content: z.string().min(10).max(12000),
      isApproved: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid cover letter update.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      const updated = await updateCoverLetter(user.id, id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Cover letter not found.' });
        return;
      }
      res.json({ coverLetter: updated });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to update cover letter.') });
    }
  });

  app.delete('/api/cover-letters/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid cover letter ID.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      await deleteCoverLetter(user.id, id);
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to delete cover letter.') });
    }
  });

  // Applications CRUD (enforces explicit approval before Submitted status)
  app.post('/api/applications', requireAuth, async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      jobId: z.number().int().positive(),
      resumeId: z.number().int().positive().nullable().optional(),
      coverLetterId: z.number().int().positive().nullable().optional(),
      status: z.enum(APPLICATION_STATUSES).default('Draft'),
      submissionChannel: z.enum(['authorized_api', 'assisted_portal']).default('assisted_portal'),
      userApproved: z.boolean().default(false),
      notes: z.string().max(2000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid application details.' });
      return;
    }
    if (parsed.data.status === 'Submitted' && !parsed.data.userApproved) {
      res.status(400).json({
        error: 'Explicit candidate review and approval is required before submitting an application.',
      });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      await createApplication(user.id, parsed.data);
      const allApps = await listApplicationsWithLogs(user.id);
      res.status(201).json({ applications: allApps });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to create application.') });
    }
  });

  app.patch('/api/applications/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(APPLICATION_STATUSES).optional(),
      notes: z.string().max(2000).optional(),
      userApproved: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid application update.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      const updated = await updateApplication(user.id, id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }
      const allApps = await listApplicationsWithLogs(user.id);
      res.json({ applications: allApps });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to update application.') });
    }
  });

  app.delete('/api/applications/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      await deleteApplication(user.id, id);
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to delete application.') });
    }
  });

  // Delete all personal data for the signed-in user
  app.delete('/api/account/data', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email || '', req.user!.name || '');
      await deleteAllUserData(user.id);
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'Failed to delete personal data.') });
    }
  });

  // Mount Vite middleware in dev or static build in production
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build missing.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`HireSmart AI running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
