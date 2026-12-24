import { getOptionalIdToken } from '../lib/firebase.ts';
import type { ParsedResumeData } from '../db/schema.ts';
import type {
  AnalysisReport,
  ApplicationRecord,
  CoverLetterRecord,
  JobListing,
  ResumeRecord,
  SkillGapPlan,
  UserProfileRecord,
  UserRecord,
} from '../types/app.ts';
import type { AtsCheckResult } from '../utils/matching.ts';
import type { ApplicationStatus } from '../utils/seedData.ts';

async function apiRequest<T>(url: string, options: RequestInit = {}, requireToken = false): Promise<T> {
  const token = await getOptionalIdToken();
  if (requireToken && !token) {
    throw new Error('Please sign in with Google to save changes to your account.');
  }
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export async function fetchPublicJobs(): Promise<{ jobs: JobListing[] }> {
  return apiRequest<{ jobs: JobListing[] }>('/api/jobs');
}

export async function fetchBootstrap(): Promise<{
  user: UserRecord;
  profile: UserProfileRecord | null;
  resumes: ResumeRecord[];
  analyses: Array<{ id: number; resumeId: number; targetJobId: number | null; analysisType: string; score: number; checks: AnalysisReport['checks']; suggestions: AnalysisReport['suggestions']; grammarIssues: AnalysisReport['grammarIssues']; missingSections: string[]; formattingConcerns: string[]; matchedKeywords: string[]; missingKeywords: string[]; createdAt: string }>;
  jobs: JobListing[];
  coverLetters: CoverLetterRecord[];
  applications: ApplicationRecord[];
}> {
  return apiRequest('/api/bootstrap', {}, true);
}

export async function saveProfileApi(data: UserProfileRecord & { name?: string }) {
  return apiRequest<{ profile: UserProfileRecord }>('/api/profile', {
    method: 'PUT',
    body: JSON.stringify(data),
  }, true);
}

export async function uploadResumeFileApi(file: File): Promise<{
  fileName: string;
  fileSizeBytes: number;
  extractedText: string;
  parsedData: ParsedResumeData;
  usedAi: boolean;
  resume: ResumeRecord | null;
}> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest('/api/resumes/parse-upload', {
    method: 'POST',
    body: formData,
  });
}

export async function saveResumeApi(payload: {
  id?: number;
  fileName: string;
  extractedText: string;
  parsedData: ParsedResumeData;
  selectedTemplate: 'classic' | 'modern';
}): Promise<{ resume: ResumeRecord }> {
  if (payload.id) {
    return apiRequest(`/api/resumes/${payload.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        parsedData: payload.parsedData,
        extractedText: payload.extractedText,
        selectedTemplate: payload.selectedTemplate,
      }),
    }, true);
  }
  return apiRequest('/api/resumes', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, true);
}

export async function deleteResumeApi(id: number) {
  return apiRequest(`/api/resumes/${id}`, { method: 'DELETE' }, true);
}

export async function runAiResumeAnalysis(payload: {
  resume: ParsedResumeData;
  resumeId?: number | null;
  targetJobId?: number | null;
  targetJobDescription?: string;
}): Promise<{ report: AnalysisReport }> {
  return apiRequest('/api/ai/analyze-resume', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function runAtsCheckApi(payload: {
  resume: ParsedResumeData;
  rawText: string;
  jobDescription: string;
  requiredSkills: string[];
  resumeId?: number | null;
  targetJobId?: number | null;
}): Promise<AtsCheckResult> {
  return apiRequest('/api/ai/ats-check', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function runSkillGapApi(payload: {
  candidateSkills: string[];
  missingSkills: string[];
  targetRole: string;
}): Promise<SkillGapPlan> {
  return apiRequest('/api/ai/skill-gap', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateCoverLetterApi(payload: {
  resume: ParsedResumeData;
  jobTitle: string;
  company: string;
  jobDescription: string;
  tone: 'concise' | 'warm' | 'direct';
}): Promise<{ content: string }> {
  return apiRequest('/api/ai/cover-letter', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function importJobApi(payload: {
  source: string;
  title: string;
  company: string;
  location: string;
  workType: 'Remote' | 'Hybrid' | 'Onsite';
  experienceLevel: string;
  minYears: number;
  salaryRange: string;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
  jobUrl: string;
  submissionChannel: 'authorized_api' | 'assisted_portal';
}): Promise<{ job: JobListing }> {
  return apiRequest('/api/jobs', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, true);
}

export async function syncMatchesApi(payload: {
  resume: ParsedResumeData;
  experienceYears: number;
  location: string;
  workTypePreference: string;
}) {
  return apiRequest('/api/matches/sync', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, true);
}

export async function createCoverLetterApi(payload: {
  jobId?: number | null;
  resumeId?: number | null;
  title: string;
  content: string;
  isApproved: boolean;
}): Promise<{ coverLetter: CoverLetterRecord }> {
  return apiRequest('/api/cover-letters', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, true);
}

export async function updateCoverLetterApi(
  id: number,
  payload: { title?: string; content: string; isApproved: boolean },
): Promise<{ coverLetter: CoverLetterRecord }> {
  return apiRequest(`/api/cover-letters/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, true);
}

export async function deleteCoverLetterApi(id: number) {
  return apiRequest(`/api/cover-letters/${id}`, { method: 'DELETE' }, true);
}

export async function createApplicationApi(payload: {
  jobId: number;
  resumeId?: number | null;
  coverLetterId?: number | null;
  status: ApplicationStatus;
  submissionChannel: 'authorized_api' | 'assisted_portal';
  userApproved: boolean;
  notes: string;
}): Promise<{ applications: ApplicationRecord[] }> {
  return apiRequest('/api/applications', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, true);
}

export async function updateApplicationApi(
  id: number,
  payload: { status?: ApplicationStatus; notes?: string; userApproved?: boolean },
): Promise<{ applications: ApplicationRecord[] }> {
  return apiRequest(`/api/applications/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, true);
}

export async function deleteApplicationApi(id: number) {
  return apiRequest(`/api/applications/${id}`, { method: 'DELETE' }, true);
}

export async function deleteAllAccountDataApi() {
  return apiRequest('/api/account/data', { method: 'DELETE' }, true);
}
