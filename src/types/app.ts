import type {
  AnalysisCheckItem,
  AnalysisSuggestionItem,
  GrammarIssueItem,
  MatchExplanationData,
  ParsedResumeData,
} from '../db/schema.ts';
import type { ApplicationStatus } from '../utils/seedData.ts';

export type WorkspaceSection =
  | 'dashboard'
  | 'resume'
  | 'ats'
  | 'jobs'
  | 'cover-letters'
  | 'applications'
  | 'profile';

export interface UserRecord {
  id: number;
  uid: string;
  name: string;
  email: string;
  role: string;
}

export interface UserProfileRecord {
  phone: string;
  location: string;
  experienceYears: number;
  preferredRoles: string[];
  workTypePreference: 'Any' | 'Remote' | 'Hybrid' | 'Onsite';
  summary: string;
}

export interface ResumeRecord {
  id: number;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  extractedText: string;
  parsedData: ParsedResumeData;
  selectedTemplate: 'classic' | 'modern';
  isPrimary: boolean;
  updatedAt: string;
}

export interface AnalysisReport {
  score: number;
  summaryVerdict?: string;
  checks: AnalysisCheckItem[];
  grammarIssues: GrammarIssueItem[];
  missingSections: string[];
  formattingConcerns: string[];
  suggestions: AnalysisSuggestionItem[];
}

export interface JobListing {
  id: number;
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
  createdAt?: string;
}

export interface JobWithMatch extends JobListing {
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  preferredMatched: string[];
  explanation: MatchExplanationData;
}

export interface CoverLetterRecord {
  id: number;
  jobId: number | null;
  resumeId: number | null;
  title: string;
  content: string;
  isApproved: boolean;
  updatedAt: string;
}

export interface ApplicationLogRecord {
  id: number;
  event: string;
  details: string;
  createdAt: string;
}

export interface ApplicationRecord {
  id: number;
  jobId: number;
  resumeId: number | null;
  coverLetterId: number | null;
  status: ApplicationStatus;
  submissionChannel: 'authorized_api' | 'assisted_portal';
  userApproved: boolean;
  notes: string;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  jobTitle: string;
  company: string;
  location: string;
  workType: string;
  jobUrl: string;
  source: string;
  logs: ApplicationLogRecord[];
}

export interface SkillGapPlan {
  overview: string;
  learningTopics: Array<{ skill: string; priority: 'High' | 'Medium' | 'Low'; studyPlan: string }>;
  portfolioProjects: Array<{ title: string; coversSkills: string[]; description: string }>;
}
