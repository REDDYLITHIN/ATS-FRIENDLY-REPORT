import { useState } from 'react';
import { ExternalLink, Trash2, X } from 'lucide-react';
import type {
  ApplicationRecord,
  CoverLetterRecord,
  JobWithMatch,
} from '../types/app.ts';
import { APPLICATION_STATUSES, type ApplicationStatus } from '../utils/seedData.ts';

interface ApplicationsViewProps {
  applications: ApplicationRecord[];
  jobs: JobWithMatch[];
  coverLetters: CoverLetterRecord[];
  resumeName: string;
  reviewJob: JobWithMatch | null;
  onClearReviewJob: () => void;
  onCreateApplication: (payload: {
    job: JobWithMatch;
    coverLetterId: number | null;
    status: ApplicationStatus;
    userApproved: boolean;
    notes: string;
  }) => Promise<void>;
  onUpdateApplication: (
    id: number,
    payload: { status?: ApplicationStatus; notes?: string; userApproved?: boolean },
  ) => Promise<void>;
  onDeleteApplication: (id: number) => Promise<void>;
}

export function ApplicationsView({
  applications,
  jobs,
  coverLetters,
  resumeName,
  reviewJob,
  onClearReviewJob,
  onCreateApplication,
  onUpdateApplication,
  onDeleteApplication,
}: ApplicationsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | ApplicationStatus>('All');
  const [selectedLogApp, setSelectedLogApp] = useState<ApplicationRecord | null>(null);
  const [draftCoverLetterId, setDraftCoverLetterId] = useState<string>('');
  const [draftNotes, setDraftNotes] = useState('');
  const [approvedCheck, setApprovedCheck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [newAppJobId, setNewAppJobId] = useState<string>(jobs[0] ? String(jobs[0].id) : '');
  const [manualReviewJob, setManualReviewJob] = useState<JobWithMatch | null>(null);

  const activeReviewJob = reviewJob ?? manualReviewJob;
  const filteredApps =
    statusFilter === 'All'
      ? applications
      : applications.filter((a) => a.status === statusFilter);

  async function submitApplication(asStatus: ApplicationStatus) {
    if (!activeReviewJob) return;
    setModalError('');
    if (asStatus === 'Submitted' && !approvedCheck) {
      setModalError('Check the approval box to confirm you reviewed the resume, cover letter, and destination before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateApplication({
        job: activeReviewJob,
        coverLetterId: draftCoverLetterId ? Number(draftCoverLetterId) : null,
        status: asStatus,
        userApproved: asStatus === 'Submitted' ? approvedCheck : approvedCheck,
        notes: draftNotes.trim(),
      });
      setDraftNotes('');
      setDraftCoverLetterId('');
      setApprovedCheck(false);
      setManualReviewJob(null);
      onClearReviewJob();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save application.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            Application Tracker
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Monitor every role from Draft to Offer with clear submission channels and timestamped activity logs.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <select
            aria-label="Choose role to prepare application"
            value={newAppJobId}
            onChange={(e) => setNewAppJobId(e.target.value)}
            className="w-full min-w-0 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] sm:w-[240px]"
          >
            {jobs.map((j) => (
              <option key={j.id} value={String(j.id)}>
                {j.title} — {j.company}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const found = jobs.find((j) => String(j.id) === newAppJobId);
              if (found) setManualReviewJob(found);
            }}
            className="w-full rounded-md bg-[#0F766E] px-4 py-2 text-xs font-medium text-white hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer sm:w-auto"
          >
            Prepare Package
          </button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1 w-fit max-w-full">
        {(['All', ...APPLICATION_STATUSES] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === status
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] bg-[#F8F9FA] text-xs font-medium text-[#475569]">
            <tr>
              <th className="px-5 py-3">Role &amp; Company</th>
              <th className="px-5 py-3">Submission Channel</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Notes</th>
              <th className="px-5 py-3">Updated</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {filteredApps.map((app) => (
              <tr key={app.id} className="hover:bg-[#F8F9FA]">
                <td className="px-5 py-3.5">
                  <p className="font-medium text-[#0F172A]">{app.jobTitle}</p>
                  <p className="text-xs text-[#64748B]">
                    {app.company} · {app.location}
                  </p>
                </td>
                <td className="px-5 py-3.5 text-xs text-[#475569]">
                  {app.submissionChannel === 'authorized_api' ? 'Authorized Partner API' : 'Assisted Portal'}
                  {app.userApproved ? ' · Approved' : ''}
                </td>
                <td className="px-5 py-3.5">
                  <select
                    aria-label={`Status for ${app.jobTitle}`}
                    value={app.status}
                    onChange={(e) =>
                      onUpdateApplication(app.id, {
                        status: e.target.value as ApplicationStatus,
                      })
                    }
                    className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                  >
                    {APPLICATION_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td className="px-5 py-3.5 max-w-[200px]">
                  <p className="truncate text-xs text-[#475569]">
                    {app.notes || 'No notes'}
                  </p>
                </td>
                <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-[#64748B]">
                  {new Date(app.updatedAt).toLocaleDateString()}
                </td>
                <td className="px-5 py-3.5 text-right">
                  <div className="inline-flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedLogApp(app)}
                      className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
                    >
                      History
                    </button>
                    <a
                      href={app.jobUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${app.company} portal`}
                      className="text-[#64748B] hover:text-[#0F172A]"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      aria-label={`Delete application for ${app.jobTitle}`}
                      onClick={() => onDeleteApplication(app.id)}
                      className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredApps.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#64748B]">
                  No applications in this status yet. Choose a role above to prepare your first application package.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Application Review & Explicit Approval Dialog */}
      {activeReviewJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Review and approve application"
        >
          <div className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  Review Application Package
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  {activeReviewJob.title} · {activeReviewJob.company}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close review dialog"
                onClick={() => {
                  setManualReviewJob(null);
                  onClearReviewJob();
                }}
                className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2 rounded-md bg-[#F8F9FA] p-4 text-xs text-[#334155]">
              <p><span className="font-medium text-[#0F172A]">Resume attached:</span> {resumeName}</p>
              <p><span className="font-medium text-[#0F172A]">Source:</span> {activeReviewJob.source}</p>
              <p>
                <span className="font-medium text-[#0F172A]">Channel:</span>{' '}
                {activeReviewJob.submissionChannel === 'authorized_api'
                  ? 'Authorized partner API integration'
                  : 'Assisted manual portal submission (opens employer career link)'}
              </p>
            </div>

            <div>
              <label htmlFor="rev-cl" className="block text-xs font-medium text-[#334155]">
                Attach cover letter (optional)
              </label>
              <select
                id="rev-cl"
                value={draftCoverLetterId}
                onChange={(e) => setDraftCoverLetterId(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              >
                <option value="">No cover letter attached</option>
                {coverLetters.map((l) => (
                  <option key={l.id} value={String(l.id)}>
                    {l.title} {l.isApproved ? '(Approved)' : '(Draft)'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rev-notes" className="block text-xs font-medium text-[#334155]">
                Application notes
              </label>
              <textarea
                id="rev-notes"
                rows={3}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Referral contact, interview availability, or follow-up reminder..."
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={approvedCheck}
                onChange={(e) => setApprovedCheck(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F766E]"
              />
              <span>
                I have reviewed my resume, cover letter, and role details. I explicitly approve recording this submission.
              </span>
            </label>

            {modalError && <p className="text-xs text-[#B91C1C]" role="alert">{modalError}</p>}

            <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitApplication('Draft')}
                className="rounded-md border border-[#CBD5E1] px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                Save as Draft
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitApplication('Submitted')}
                className="rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
              >
                {activeReviewJob.submissionChannel === 'authorized_api'
                  ? 'Approve & Submit'
                  : 'Approve & Mark Submitted'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Activity Log Modal */}
      {selectedLogApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Application activity log"
        >
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F172A]">
                  {selectedLogApp.jobTitle}
                </h3>
                <p className="text-xs text-[#64748B]">{selectedLogApp.company}</p>
              </div>
              <button
                type="button"
                aria-label="Close activity log"
                onClick={() => setSelectedLogApp(null)}
                className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <ul className="divide-y divide-[#E2E8F0] max-h-[300px] overflow-y-auto">
              {selectedLogApp.logs.map((log) => (
                <li key={log.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0F172A]">{log.event}</span>
                    <span className="font-mono tabular-nums text-[#64748B]">
                      {new Date(log.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 text-[#475569]">{log.details}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
