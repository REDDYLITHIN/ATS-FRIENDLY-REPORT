import { ArrowRight } from 'lucide-react';
import type {
  AnalysisReport,
  ApplicationRecord,
  CoverLetterRecord,
  JobWithMatch,
  WorkspaceSection,
} from '../types/app.ts';

interface DashboardViewProps {
  candidateName: string;
  analysis: AnalysisReport;
  matchedJobs: JobWithMatch[];
  coverLetters: CoverLetterRecord[];
  applications: ApplicationRecord[];
  isSignedIn: boolean;
  onNavigate: (section: WorkspaceSection) => void;
  onSelectJob: (job: JobWithMatch) => void;
}

export function DashboardView({
  candidateName,
  analysis,
  matchedJobs,
  coverLetters,
  applications,
  isSignedIn,
  onNavigate,
  onSelectJob,
}: DashboardViewProps) {
  const avgTopMatch =
    matchedJobs.length > 0
      ? Math.round(
          matchedJobs
            .slice(0, 3)
            .reduce((acc, j) => acc + j.matchScore, 0) / Math.min(3, matchedJobs.length),
        )
      : 0;
  const activeApps = applications.filter((a) => !['Rejected'].includes(a.status)).length;
  const interviewCount = applications.filter((a) => a.status === 'Interview' || a.status === 'Offer').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            {candidateName ? `Welcome back, ${candidateName.split(' ')[0]}` : 'Welcome to HireSmart AI'}
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            {isSignedIn
              ? 'Your resumes, India job matches, cover letters, and application logs are synced to PostgreSQL.'
              : 'Upload your resume to match India-only roles, or sign in with Google to save your workspace.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('resume')}
          className="inline-flex items-center gap-2 rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open Resume Studio
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* KPI Strip — single flat bordered row with hairline dividers */}
      <div className="grid grid-cols-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Resume Readiness</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {analysis.score} / 100
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            {analysis.suggestions.filter((s) => !s.accepted).length} edit suggestion(s) open
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Top 3 Role Match</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0F766E]">
            {avgTopMatch}%
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Across {matchedJobs.length} active role(s)
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Tracked Applications</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {activeApps}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            {interviewCount} in interview or offer stage
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Saved Cover Letters</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {coverLetters.length}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            {coverLetters.filter((l) => l.isApproved).length} approved for use
          </p>
        </div>
      </div>

      {/* Main Split: Top Matched Jobs + Resume Action Checklist */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-[#E2E8F0] bg-white lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Strongest job matches
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              See all roles
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8F9FA] text-xs font-medium text-[#475569]">
                <tr>
                  <th className="px-5 py-2.5">Position</th>
                  <th className="px-5 py-2.5">Location</th>
                  <th className="px-5 py-2.5">Channel</th>
                  <th className="px-5 py-2.5 text-right">Match</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {matchedJobs.slice(0, 5).map((job) => (
                  <tr
                    key={job.id}
                    className="hover:bg-[#F8F9FA] transition-colors"
                  >
                    <td className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => onSelectJob(job)}
                        className="text-left font-medium text-[#0F172A] hover:text-[#0F766E] cursor-pointer"
                      >
                        {job.title}
                      </button>
                      <p className="text-xs text-[#64748B]">{job.company}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-[#475569]">
                      {job.location} · {job.workType}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#64748B]">
                      {job.submissionChannel === 'authorized_api' ? 'Partner API' : 'Assisted Portal'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-sm font-semibold tabular-nums text-[#0F766E]">
                      {job.matchScore}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-lg border border-[#E2E8F0] bg-white lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Latest resume checks
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('ats')}
              className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              ATS report
            </button>
          </div>
          {analysis.checks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
              <p className="text-sm text-[#475569]">No resume analyzed yet.</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Upload a PDF, DOCX, or TXT resume in Resume Studio to see checks here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('resume')}
                className="mt-4 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                Upload Resume
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E8F0] px-5 py-2 flex-1">
              {analysis.checks.slice(0, 5).map((chk, idx) => (
                <li key={idx} className="py-3">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-[#0F172A]">{chk.label}</span>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        chk.status === 'pass'
                          ? 'text-[#15803D]'
                          : chk.status === 'warn'
                            ? 'text-[#B45309]'
                            : 'text-[#B91C1C]'
                      }`}
                    >
                      {chk.status === 'pass' ? 'Passed' : chk.status === 'warn' ? 'Review' : 'Needs fix'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#64748B]">{chk.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Application Pipeline */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Recent application activity
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Manage tracker
          </button>
        </div>
        {applications.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-[#475569]">No applications tracked yet.</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Pick a matched role from Job Matches to prepare a draft and review it before submitting.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="mt-4 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              Browse Matched Jobs
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8F9FA] text-xs font-medium text-[#475569]">
                <tr>
                  <th className="px-5 py-2.5">Role &amp; Company</th>
                  <th className="px-5 py-2.5">Channel</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {applications.slice(0, 4).map((app) => (
                  <tr key={app.id} className="hover:bg-[#F8F9FA]">
                    <td className="px-5 py-3">
                      <p className="font-medium text-[#0F172A]">{app.jobTitle}</p>
                      <p className="text-xs text-[#64748B]">{app.company}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-[#64748B]">
                      {app.submissionChannel === 'authorized_api' ? 'Partner API' : 'Assisted Portal'}
                    </td>
                    <td className="px-5 py-3 text-xs font-medium text-[#0F172A]">
                      {app.status}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-[#64748B]">
                      {new Date(app.updatedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
