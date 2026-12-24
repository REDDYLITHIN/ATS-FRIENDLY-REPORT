import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Briefcase,
  CheckSquare,
  FileCheck2,
  FileText,
  LayoutDashboard,
  Mail,
  Menu,
  User,
  X,
} from 'lucide-react';
import { auth, logOut, signInWithGoogle } from './lib/firebase.ts';
import type { ParsedResumeData } from './db/schema.ts';
import type {
  AnalysisReport,
  ApplicationRecord,
  CoverLetterRecord,
  JobListing,
  JobWithMatch,
  ResumeRecord,
  UserProfileRecord,
  UserRecord,
  WorkspaceSection,
} from './types/app.ts';
import {
  createApplicationApi,
  createCoverLetterApi,
  deleteAllAccountDataApi,
  deleteApplicationApi,
  deleteCoverLetterApi,
  deleteResumeApi,
  fetchBootstrap,
  fetchPublicJobs,
  importJobApi,
  saveProfileApi,
  saveResumeApi,
  updateApplicationApi,
  updateCoverLetterApi,
} from './services/api.ts';
import { calculateJobMatch, resumeToPlainText } from './utils/matching.ts';
import {
  EMPTY_ANALYSIS_REPORT,
  EMPTY_RESUME_DATA,
  isIndiaLocation,
  type ApplicationStatus,
} from './utils/seedData.ts';
import { LandingPage } from './components/LandingPage.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ResumeStudio } from './components/ResumeStudio.tsx';
import { AtsReportView } from './components/AtsReportView.tsx';
import { JobMatchesView } from './components/JobMatchesView.tsx';
import { CoverLetterView } from './components/CoverLetterView.tsx';
import { ApplicationsView } from './components/ApplicationsView.tsx';
import { ProfileView } from './components/ProfileAdminViews.tsx';

const NAV_ITEMS: Array<{ id: WorkspaceSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'resume', label: 'Resume Studio', icon: FileText },
  { id: 'ats', label: 'ATS Report', icon: FileCheck2 },
  { id: 'jobs', label: 'Job Matches', icon: Briefcase },
  { id: 'cover-letters', label: 'Cover Letters', icon: Mail },
  { id: 'applications', label: 'Applications', icon: CheckSquare },
  { id: 'profile', label: 'Profile & Privacy', icon: User },
];

const DEFAULT_PROFILE: UserProfileRecord = {
  phone: '',
  location: 'India',
  experienceYears: 0,
  preferredRoles: [],
  workTypePreference: 'Any',
  summary: '',
};

export default function App() {
  const [mode, setMode] = useState<'landing' | 'workspace'>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'workspace' : 'landing';
  });
  const [section, setSection] = useState<WorkspaceSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [toast, setToast] = useState('');

  const [userRecord, setUserRecord] = useState<UserRecord | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord>(DEFAULT_PROFILE);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [savedResumes, setSavedResumes] = useState<ResumeRecord[]>([]);
  const [activeResumeId, setActiveResumeId] = useState<number | null>(null);
  const [resumeFileName, setResumeFileName] = useState('No resume uploaded');
  const [resumeData, setResumeData] = useState<ParsedResumeData>(EMPTY_RESUME_DATA);
  const [extractedText, setExtractedText] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<'classic' | 'modern'>('modern');
  const [analysis, setAnalysis] = useState<AnalysisReport>(EMPTY_ANALYSIS_REPORT);
  const [coverLetters, setCoverLetters] = useState<CoverLetterRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);

  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [coverLetterJobId, setCoverLetterJobId] = useState<number | null>(null);
  const [reviewJob, setReviewJob] = useState<JobWithMatch | null>(null);

  function showNotice(message: string) {
    setToast(message);
    setTimeout(() => setToast((prev) => (prev === message ? '' : prev)), 3200);
  }

  // Load public India-only jobs immediately from PostgreSQL
  useEffect(() => {
    fetchPublicJobs()
      .then((res) => setJobs(res.jobs.filter((j) => isIndiaLocation(j.location))))
      .catch((err) => console.error('Failed to fetch jobs:', err));
  }, []);

  // Subscribe to Firebase Authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setAuthReady(true);
      if (!fbUser) {
        setIsSignedIn(false);
        setUserRecord(null);
        return;
      }
      setIsSignedIn(true);
      try {
        const data = await fetchBootstrap();
        setUserRecord(data.user);
        if (data.profile) {
          setProfile({
            phone: data.profile.phone || '',
            location: data.profile.location || '',
            experienceYears: data.profile.experienceYears ?? 0,
            preferredRoles: data.profile.preferredRoles || [],
            workTypePreference: data.profile.workTypePreference || 'Any',
            summary: data.profile.summary || '',
          });
        }
        setJobs(data.jobs.filter((j) => isIndiaLocation(j.location)));
        setSavedResumes(data.resumes);
        if (data.resumes.length > 0) {
          const primary = data.resumes.find((r) => r.isPrimary) ?? data.resumes[0];
          setActiveResumeId(primary.id);
          setResumeFileName(primary.fileName);
          setResumeData(primary.parsedData);
          setExtractedText(primary.extractedText || resumeToPlainText(primary.parsedData));
          setSelectedTemplate(primary.selectedTemplate === 'classic' ? 'classic' : 'modern');
        }
        const latestGeneral = data.analyses.find((a) => a.analysisType === 'general');
        if (latestGeneral) {
          setAnalysis({
            score: latestGeneral.score,
            checks: latestGeneral.checks,
            suggestions: latestGeneral.suggestions,
            grammarIssues: latestGeneral.grammarIssues,
            missingSections: latestGeneral.missingSections,
            formattingConcerns: latestGeneral.formattingConcerns,
          });
        }
        setCoverLetters(data.coverLetters);
        setApplications(data.applications);
      } catch (err) {
        console.error('Bootstrap failed:', err);
        setAuthError(err instanceof Error ? err.message : 'Unable to sync account data.');
      }
    });
    return unsubscribe;
  }, []);

  const matchedJobs = useMemo<JobWithMatch[]>(() => {
    return jobs
      .map((job) => {
        const match = calculateJobMatch(
          resumeData,
          profile.experienceYears,
          profile.location || resumeData.location,
          profile.workTypePreference,
          job,
        );
        return {
          ...job,
          matchScore: match.matchScore,
          matchedSkills: match.matchedSkills,
          missingSkills: match.missingSkills,
          preferredMatched: match.preferredMatched,
          explanation: match.explanation,
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [jobs, resumeData, profile]);

  const selectedJob = useMemo(
    () => matchedJobs.find((j) => j.id === selectedJobId) ?? null,
    [matchedJobs, selectedJobId],
  );

  async function handleSignIn() {
    setAuthError('');
    try {
      await signInWithGoogle();
      setMode('workspace');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.');
    }
  }

  async function handleSignOut() {
    await logOut();
    setSavedResumes([]);
    setActiveResumeId(null);
    setCoverLetters([]);
    setApplications([]);
    setUserRecord(null);
    setResumeData(EMPTY_RESUME_DATA);
    setResumeFileName('No resume uploaded');
    setExtractedText('');
    setAnalysis(EMPTY_ANALYSIS_REPORT);
    setProfile(DEFAULT_PROFILE);
    showNotice('Signed out cleanly.');
  }

  async function handleSaveResume() {
    if (!isSignedIn) return;
    const res = await saveResumeApi({
      id: activeResumeId ?? undefined,
      fileName: resumeFileName,
      extractedText,
      parsedData: resumeData,
      selectedTemplate,
    });
    setActiveResumeId(res.resume.id);
    setSavedResumes((prev) => {
      const others = prev.filter((r) => r.id !== res.resume.id);
      return [res.resume, ...others];
    });
  }

  async function handleDeleteResume(id: number) {
    if (isSignedIn) {
      await deleteResumeApi(id);
    }
    setSavedResumes((prev) => prev.filter((r) => r.id !== id));
    if (activeResumeId === id) setActiveResumeId(null);
    showNotice('Resume deleted.');
  }

  async function handleImportJob(payload: Omit<JobListing, 'id' | 'externalJobId' | 'createdAt'>) {
    if (isSignedIn) {
      const normalizedWorkType: 'Remote' | 'Hybrid' | 'Onsite' =
        payload.workType === 'Remote' || payload.workType === 'Onsite'
          ? payload.workType
          : 'Hybrid';
      const res = await importJobApi({ ...payload, workType: normalizedWorkType });
      setJobs((prev) => [res.job, ...prev]);
      setSelectedJobId(res.job.id);
      showNotice(`Imported ${res.job.title} to PostgreSQL.`);
    } else {
      const tempJob: JobListing = {
        ...payload,
        id: Date.now(),
        externalJobId: `local-${Date.now()}`,
      };
      setJobs((prev) => [tempJob, ...prev]);
      setSelectedJobId(tempJob.id);
      showNotice(`Added ${tempJob.title} to session preview.`);
    }
  }

  async function handleSaveLetter(payload: {
    id?: number;
    jobId: number | null;
    title: string;
    content: string;
    isApproved: boolean;
  }) {
    if (isSignedIn) {
      const res = payload.id
        ? await updateCoverLetterApi(payload.id, payload)
        : await createCoverLetterApi({ ...payload, resumeId: activeResumeId });
      setCoverLetters((prev) => [res.coverLetter, ...prev.filter((l) => l.id !== res.coverLetter.id)]);
    } else {
      const localLetter: CoverLetterRecord = {
        id: payload.id ?? Date.now(),
        jobId: payload.jobId,
        resumeId: activeResumeId,
        title: payload.title,
        content: payload.content,
        isApproved: payload.isApproved,
        updatedAt: new Date().toISOString(),
      };
      setCoverLetters((prev) => [localLetter, ...prev.filter((l) => l.id !== localLetter.id)]);
    }
  }

  async function handleDeleteLetter(id: number) {
    if (isSignedIn) {
      await deleteCoverLetterApi(id);
    }
    setCoverLetters((prev) => prev.filter((l) => l.id !== id));
    showNotice('Cover letter deleted.');
  }

  async function handleCreateApplication(payload: {
    job: JobWithMatch;
    coverLetterId: number | null;
    status: ApplicationStatus;
    userApproved: boolean;
    notes: string;
  }) {
    if (isSignedIn) {
      const res = await createApplicationApi({
        jobId: payload.job.id,
        resumeId: activeResumeId,
        coverLetterId: payload.coverLetterId,
        status: payload.status,
        submissionChannel: payload.job.submissionChannel,
        userApproved: payload.userApproved,
        notes: payload.notes,
      });
      setApplications(res.applications);
    } else {
      const now = new Date().toISOString();
      const localApp: ApplicationRecord = {
        id: Date.now(),
        jobId: payload.job.id,
        resumeId: activeResumeId,
        coverLetterId: payload.coverLetterId,
        status: payload.status,
        submissionChannel: payload.job.submissionChannel,
        userApproved: payload.userApproved,
        notes: payload.notes,
        submittedAt: payload.status === 'Submitted' ? now : null,
        createdAt: now,
        updatedAt: now,
        jobTitle: payload.job.title,
        company: payload.job.company,
        location: payload.job.location,
        workType: payload.job.workType,
        jobUrl: payload.job.jobUrl,
        source: payload.job.source,
        logs: [
          {
            id: Date.now() + 1,
            event: payload.status === 'Submitted' ? 'Application Submitted' : `Created as ${payload.status}`,
            details: payload.notes || 'Prepared in interactive session preview.',
            createdAt: now,
          },
        ],
      };
      setApplications((prev) => [localApp, ...prev]);
    }
    setSection('applications');
    showNotice(
      payload.status === 'Submitted'
        ? `Application recorded as Submitted for ${payload.job.company}.`
        : `Saved ${payload.job.company} application as ${payload.status}.`,
    );
  }

  async function handleUpdateApplication(
    id: number,
    payload: { status?: ApplicationStatus; notes?: string; userApproved?: boolean },
  ) {
    if (isSignedIn) {
      const res = await updateApplicationApi(id, payload);
      setApplications(res.applications);
    } else {
      setApplications((prev) =>
        prev.map((app) => {
          if (app.id !== id) return app;
          const nextStatus = payload.status ?? app.status;
          const now = new Date().toISOString();
          return {
            ...app,
            status: nextStatus,
            notes: payload.notes ?? app.notes,
            updatedAt: now,
            logs:
              payload.status && payload.status !== app.status
                ? [
                    {
                      id: Date.now(),
                      event: `Status changed to ${payload.status}`,
                      details: `Updated from ${app.status} to ${payload.status}.`,
                      createdAt: now,
                    },
                    ...app.logs,
                  ]
                : app.logs,
          };
        }),
      );
    }
  }

  async function handleDeleteApplication(id: number) {
    if (isSignedIn) {
      await deleteApplicationApi(id);
    }
    setApplications((prev) => prev.filter((a) => a.id !== id));
    showNotice('Application removed.');
  }

  async function handleSaveProfile(data: UserProfileRecord & { name: string }) {
    if (isSignedIn) {
      const res = await saveProfileApi(data);
      setProfile(res.profile);
      setUserRecord((prev) => (prev ? { ...prev, name: data.name } : prev));
    } else {
      setProfile({
        phone: data.phone,
        location: data.location,
        experienceYears: data.experienceYears,
        preferredRoles: data.preferredRoles,
        workTypePreference: data.workTypePreference,
        summary: data.summary,
      });
    }
  }

  async function handleDeleteAllData() {
    if (!isSignedIn) return;
    await deleteAllAccountDataApi();
    setSavedResumes([]);
    setActiveResumeId(null);
    setCoverLetters([]);
    setApplications([]);
    setProfile({
      phone: '',
      location: '',
      experienceYears: 0,
      preferredRoles: [],
      workTypePreference: 'Any',
      summary: '',
    });
    showNotice('All stored personal data deleted.');
  }

  if (mode === 'landing') {
    return (
      <LandingPage
        jobs={jobs}
        isSignedIn={isSignedIn}
        onSignIn={handleSignIn}
        onEnterWorkspace={(target) => {
          if (target) setSection(target);
          setMode('workspace');
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === section);

  return (
    <div className="flex min-h-screen bg-[#F8F9FA] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:flex-col lg:border-r lg:border-[#E2E8F0] lg:bg-white lg:shrink-0">
        <div className="flex h-16 items-center border-b border-[#E2E8F0] px-5">
          <button
            type="button"
            onClick={() => setMode('landing')}
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap cursor-pointer"
          >
            HireSmart AI
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Workspace navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#F1F5F9] text-[#0F766E]'
                    : 'text-[#475569] hover:bg-[#F8F9FA] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E2E8F0] p-4">
          {isSignedIn ? (
            <div className="space-y-2">
              <p className="truncate text-xs font-medium text-[#0F172A]">
                {userRecord?.name || 'Signed in'}
              </p>
              <p className="truncate text-xs text-[#64748B]">{userRecord?.email}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-[#64748B]">India job board active</p>
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full rounded-md bg-[#0F766E] px-3 py-2 text-xs font-medium text-white hover:bg-[#115E59] cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-[#0F172A]/40 cursor-pointer"
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white border-r border-[#E2E8F0]">
            <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] px-4">
              <span className="font-display text-base font-bold text-[#0F172A]">HireSmart AI</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileNavOpen(false)}
                className="p-1 text-[#64748B]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSection(id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium ${
                    section === id ? 'bg-[#F1F5F9] text-[#0F766E]' : 'text-[#475569]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </nav>
            <div className="border-t border-[#E2E8F0] p-4">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setMode('landing');
                }}
                className="text-xs font-medium text-[#475569]"
              >
                Back to overview page
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 lg:h-16 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-md p-1.5 text-[#475569] hover:bg-[#F1F5F9] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="truncate font-display text-sm font-semibold text-[#0F172A] lg:text-base">
              {activeNav?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMode('landing')}
              className="hidden sm:inline-flex text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap cursor-pointer"
            >
              Home
            </button>
            {authReady && !isSignedIn && (
              <button
                type="button"
                onClick={handleSignIn}
                className="rounded-md bg-[#0F766E] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#115E59] whitespace-nowrap cursor-pointer"
              >
                Sign in with Google
              </button>
            )}
            {isSignedIn && (
              <button
                type="button"
                onClick={() => setSection('profile')}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] hover:text-[#0F766E] whitespace-nowrap cursor-pointer"
              >
                <span className="max-w-[140px] truncate">{userRecord?.name || 'Account'}</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {authError && (
            <div className="mb-5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]" role="alert">
              {authError}
            </div>
          )}
          {toast && (
            <div className="mb-5 rounded-md border border-[#99F6E4] bg-[#F0FDFA] px-4 py-2.5 text-sm text-[#115E59]">
              {toast}
            </div>
          )}

          {section === 'dashboard' && (
            <DashboardView
              candidateName={userRecord?.name || resumeData.fullName}
              analysis={analysis}
              matchedJobs={matchedJobs}
              coverLetters={coverLetters}
              applications={applications}
              isSignedIn={isSignedIn}
              onNavigate={setSection}
              onSelectJob={(job) => {
                setSelectedJobId(job.id);
                setSection('jobs');
              }}
            />
          )}

          {section === 'resume' && (
            <ResumeStudio
              resume={resumeData}
              extractedText={extractedText}
              fileName={resumeFileName}
              selectedTemplate={selectedTemplate}
              analysis={analysis}
              savedResumes={savedResumes}
              activeResumeId={activeResumeId}
              isSignedIn={isSignedIn}
              onUpdateResume={(next, text, name) => {
                setResumeData(next);
                if (text !== undefined) setExtractedText(text);
                if (name) setResumeFileName(name);
              }}
              onSelectTemplate={setSelectedTemplate}
              onUpdateAnalysis={setAnalysis}
              onSaveResume={handleSaveResume}
              onSelectSavedResume={(rec) => {
                setActiveResumeId(rec.id);
                setResumeFileName(rec.fileName);
                setResumeData(rec.parsedData);
                setExtractedText(rec.extractedText || resumeToPlainText(rec.parsedData));
                setSelectedTemplate(rec.selectedTemplate === 'classic' ? 'classic' : 'modern');
              }}
              onDeleteResume={handleDeleteResume}
              onUploadComplete={(rec, data, text, name) => {
                setResumeData(data);
                setExtractedText(text);
                setResumeFileName(name);
                if (rec) {
                  setActiveResumeId(rec.id);
                  setSavedResumes((prev) => [rec, ...prev.filter((r) => r.id !== rec.id)]);
                }
              }}
            />
          )}

          {section === 'ats' && (
            <AtsReportView
              resume={resumeData}
              extractedText={extractedText}
              activeResumeId={activeResumeId}
              jobs={matchedJobs}
            />
          )}

          {section === 'jobs' && (
            <JobMatchesView
              resume={resumeData}
              jobs={matchedJobs}
              selectedJob={selectedJob}
              isSignedIn={isSignedIn}
              onSelectJob={(job) => setSelectedJobId(job?.id ?? null)}
              onImportJob={handleImportJob}
              onStartCoverLetter={(jobId) => {
                setCoverLetterJobId(jobId);
                setSection('cover-letters');
              }}
              onPrepareApplication={(job) => {
                setReviewJob(job);
                setSection('applications');
              }}
            />
          )}

          {section === 'cover-letters' && (
            <CoverLetterView
              resume={resumeData}
              jobs={matchedJobs}
              coverLetters={coverLetters}
              initialJobId={coverLetterJobId}
              isSignedIn={isSignedIn}
              onSaveLetter={handleSaveLetter}
              onDeleteLetter={handleDeleteLetter}
            />
          )}

          {section === 'applications' && (
            <ApplicationsView
              applications={applications}
              jobs={matchedJobs}
              coverLetters={coverLetters}
              resumeName={resumeFileName}
              reviewJob={reviewJob}
              onClearReviewJob={() => setReviewJob(null)}
              onCreateApplication={handleCreateApplication}
              onUpdateApplication={handleUpdateApplication}
              onDeleteApplication={handleDeleteApplication}
            />
          )}

          {section === 'profile' && (
            <ProfileView
              user={userRecord}
              profile={profile}
              isSignedIn={isSignedIn}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onSaveProfile={handleSaveProfile}
              onDeleteAllData={handleDeleteAllData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
