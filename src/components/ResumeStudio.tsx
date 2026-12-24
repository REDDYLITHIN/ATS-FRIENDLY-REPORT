import { useRef, useState } from 'react';
import {
  Upload,
  Loader2,
  Download,
  Printer,
  Check,
  X,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ParsedResumeData } from '../db/schema.ts';
import type { AnalysisReport, ResumeRecord } from '../types/app.ts';
import {
  runAiResumeAnalysis,
  uploadResumeFileApi,
} from '../services/api.ts';
import { parseResumeTextLocally } from '../utils/resumeParser.ts';
import { resumeToPlainText } from '../utils/matching.ts';
import { downloadResumeAsDocx, downloadResumeAsPdf } from '../utils/exportResume.ts';

interface ResumeStudioProps {
  resume: ParsedResumeData;
  extractedText: string;
  fileName: string;
  selectedTemplate: 'classic' | 'modern';
  analysis: AnalysisReport;
  savedResumes: ResumeRecord[];
  activeResumeId: number | null;
  isSignedIn: boolean;
  onUpdateResume: (data: ParsedResumeData, text?: string, name?: string) => void;
  onSelectTemplate: (template: 'classic' | 'modern') => void;
  onUpdateAnalysis: (report: AnalysisReport) => void;
  onSaveResume: () => Promise<void>;
  onSelectSavedResume: (record: ResumeRecord) => void;
  onDeleteResume: (id: number) => Promise<void>;
  onUploadComplete: (record: ResumeRecord | null, data: ParsedResumeData, text: string, name: string) => void;
}

type StudioTab = 'upload' | 'editor' | 'analysis' | 'preview';

export function ResumeStudio({
  resume,
  extractedText,
  fileName,
  selectedTemplate,
  analysis,
  savedResumes,
  activeResumeId,
  isSignedIn,
  onUpdateResume,
  onSelectTemplate,
  onUpdateAnalysis,
  onSaveResume,
  onSelectSavedResume,
  onDeleteResume,
  onUploadComplete,
}: ResumeStudioProps) {
  const [tab, setTab] = useState<StudioTab>(() => (resume.fullName.trim() ? 'analysis' : 'upload'));
  const [pasteText, setPasteText] = useState(extractedText);
  const [skillInput, setSkillInput] = useState('');
  const [targetJd, setTargetJd] = useState('');
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    setError('');
    setStatusMsg('');
    setUploading(true);
    try {
      const res = await uploadResumeFileApi(file);
      onUploadComplete(res.resume, res.parsedData, res.extractedText, res.fileName);
      setPasteText(res.extractedText);
      setStatusMsg(
        `Parsed ${res.fileName} (${Math.max(1, Math.round(res.fileSizeBytes / 1024))} KB)${res.usedAi ? ' with AI extraction' : ''}. Review details before running analysis.`,
      );
      setTab('editor');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse uploaded file.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function handleParsePasted() {
    if (pasteText.trim().length < 25) {
      setError('Paste at least a short resume excerpt (25+ characters) to extract sections.');
      return;
    }
    setError('');
    const parsed = parseResumeTextLocally(pasteText);
    onUpdateResume(parsed, pasteText, 'pasted-resume.txt');
    setStatusMsg('Extracted structured sections from pasted text. Review and edit below.');
    setTab('editor');
  }

  async function handleRunAnalysis() {
    setError('');
    setStatusMsg('');
    setAnalyzing(true);
    try {
      const res = await runAiResumeAnalysis({
        resume,
        resumeId: activeResumeId,
        targetJobDescription: targetJd,
      });
      onUpdateAnalysis({
        ...res.report,
        suggestions: res.report.suggestions.map((s) => ({ ...s, accepted: false })),
      });
      setStatusMsg('AI analysis updated using your current resume content.');
      setTab('analysis');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI analysis request failed.');
    } finally {
      setAnalyzing(false);
    }
  }

  function handleApplySuggestion(id: string) {
    const sug = analysis.suggestions.find((s) => s.id === id);
    if (!sug || sug.accepted) return;

    const updatedExp = resume.experience.map((exp) => ({
      ...exp,
      bullets: exp.bullets.map((b) =>
        b.trim() === sug.original.trim() || b.includes(sug.original.trim().slice(0, 28))
          ? sug.suggested
          : b,
      ),
    }));

    const updatedSummary =
      resume.summary.trim() === sug.original.trim() ? sug.suggested : resume.summary;

    const nextResume = { ...resume, experience: updatedExp, summary: updatedSummary };
    onUpdateResume(nextResume, resumeToPlainText(nextResume));
    onUpdateAnalysis({
      ...analysis,
      suggestions: analysis.suggestions.map((s) => (s.id === id ? { ...s, accepted: true } : s)),
    });
    setStatusMsg(`Applied suggestion for ${sug.section}. Save or export whenever ready.`);
  }

  function handleDismissSuggestion(id: string) {
    onUpdateAnalysis({
      ...analysis,
      suggestions: analysis.suggestions.filter((s) => s.id !== id),
    });
  }

  async function handleSave() {
    setError('');
    setStatusMsg('');
    setSaving(true);
    try {
      await onSaveResume();
      setStatusMsg(isSignedIn ? 'Resume saved to PostgreSQL.' : 'Changes applied in this session. Sign in with Google to save permanently.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save resume.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDocxExport() {
    setExportingDocx(true);
    try {
      await downloadResumeAsDocx(resume, selectedTemplate);
    } finally {
      setExportingDocx(false);
    }
  }

  function addSkill() {
    const clean = skillInput.trim();
    if (!clean) return;
    if (!resume.skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      onUpdateResume({ ...resume, skills: [...resume.skills, clean] });
    }
    setSkillInput('');
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            Resume Studio
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Active document: <span className="font-medium text-[#0F172A]">{fileName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saving ? 'Saving...' : isSignedIn ? 'Save Resume' : 'Apply Changes'}
          </button>
          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={analyzing}
            className="inline-flex items-center gap-2 rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {analyzing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {analyzing ? 'Analyzing...' : 'Run AI Analysis'}
          </button>
        </div>
      </div>

      {/* Studio Tabs */}
      <div className="no-print flex items-center gap-1 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1 w-fit max-w-full" role="tablist" aria-label="Resume Studio sections">
        {(
          [
            ['upload', 'Upload & Parse'],
            ['editor', 'Review & Edit'],
            ['analysis', 'AI Feedback'],
            ['preview', 'Template & Export'],
          ] as Array<[StudioTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === id ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="no-print rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]" role="alert">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="no-print rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#15803D]">
          {statusMsg}
        </div>
      )}

      {/* TAB 1: UPLOAD & PARSE */}
      {tab === 'upload' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 lg:col-span-7 space-y-5">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F172A]">
                Upload PDF, DOCX, or TXT resume
              </h3>
              <p className="mt-1 text-xs text-[#64748B]">
                Maximum file size 5 MB. Text is extracted on the server and structured into editable sections.
              </p>
            </div>

            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#94A3B8] bg-[#F8F9FA] px-6 py-10 text-center">
              <Upload className="h-6 w-6 text-[#0F766E]" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-[#0F172A]">
                Choose a resume file from your computer
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Accepts text-based .pdf, .docx, and .txt files
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
                className="sr-only"
                id="resume-file-input"
              />
              <label
                htmlFor="resume-file-input"
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59]"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Parsing file...
                  </>
                ) : (
                  'Select Resume File'
                )}
              </label>
            </div>

            <div className="border-t border-[#E2E8F0] pt-5 space-y-3">
              <label htmlFor="paste-resume" className="block text-sm font-medium text-[#0F172A]">
                Or paste raw resume text
              </label>
              <textarea
                id="paste-resume"
                rows={7}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste your resume text here to parse contact details, skills, experience, and education..."
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              />
              <button
                type="button"
                onClick={handleParsePasted}
                className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                Extract Sections from Text
              </button>
            </div>
          </div>

          <aside className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Saved resumes ({savedResumes.length})
            </h3>
            {savedResumes.length === 0 ? (
              <p className="text-xs leading-relaxed text-[#64748B]">
                {isSignedIn
                  ? 'Upload or save a resume to keep versions synced privately in your account.'
                  : 'Sign in with Google to save multiple resume versions privately in PostgreSQL.'}
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {savedResumes.map((rec) => (
                  <li key={rec.id} className="flex items-center justify-between gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectSavedResume(rec)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="truncate text-sm font-medium text-[#0F172A]">{rec.fileName}</p>
                      <p className="text-xs text-[#64748B]">
                        {rec.id === activeResumeId ? 'Active' : 'Saved'} · {new Date(rec.updatedAt).toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${rec.fileName}`}
                      onClick={() => onDeleteResume(rec.id)}
                      className="p-1 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}

      {/* TAB 2: REVIEW & EDIT */}
      {tab === 'editor' && (
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="ed-name" className="block text-xs font-medium text-[#334155]">Full name</label>
              <input
                id="ed-name"
                type="text"
                value={resume.fullName}
                onChange={(e) => onUpdateResume({ ...resume, fullName: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>
            <div>
              <label htmlFor="ed-headline" className="block text-xs font-medium text-[#334155]">Headline</label>
              <input
                id="ed-headline"
                type="text"
                value={resume.headline}
                onChange={(e) => onUpdateResume({ ...resume, headline: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>
            <div>
              <label htmlFor="ed-email" className="block text-xs font-medium text-[#334155]">Email</label>
              <input
                id="ed-email"
                type="email"
                value={resume.email}
                onChange={(e) => onUpdateResume({ ...resume, email: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>
            <div>
              <label htmlFor="ed-phone" className="block text-xs font-medium text-[#334155]">Phone</label>
              <input
                id="ed-phone"
                type="text"
                value={resume.phone}
                onChange={(e) => onUpdateResume({ ...resume, phone: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>
            <div>
              <label htmlFor="ed-location" className="block text-xs font-medium text-[#334155]">Location</label>
              <input
                id="ed-location"
                type="text"
                value={resume.location}
                onChange={(e) => onUpdateResume({ ...resume, location: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>
            <div>
              <label htmlFor="ed-portfolio" className="block text-xs font-medium text-[#334155]">GitHub / Portfolio</label>
              <input
                id="ed-portfolio"
                type="text"
                value={resume.portfolio}
                onChange={(e) => onUpdateResume({ ...resume, portfolio: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] pt-5">
            <label htmlFor="ed-summary" className="block text-xs font-medium text-[#334155]">Professional summary</label>
            <textarea
              id="ed-summary"
              rows={3}
              value={resume.summary}
              onChange={(e) => onUpdateResume({ ...resume, summary: e.target.value })}
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </div>

          <div className="border-t border-[#E2E8F0] pt-5 space-y-3">
            <p className="text-xs font-medium text-[#334155]">Verified skills ({resume.skills.length})</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-[#0F172A]">
              {resume.skills.map((skill) => (
                <span key={skill} className="inline-flex items-center gap-1 border-b border-[#CBD5E1] pb-0.5">
                  {skill}
                  <button
                    type="button"
                    aria-label={`Remove skill ${skill}`}
                    onClick={() =>
                      onUpdateResume({ ...resume, skills: resume.skills.filter((s) => s !== skill) })
                    }
                    className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex max-w-sm items-center gap-2 pt-1">
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                placeholder="Add verified skill..."
                aria-label="New skill name"
                className="flex-1 rounded-md border border-[#CBD5E1] px-3 py-1.5 text-sm text-[#0F172A]"
              />
              <button
                type="button"
                onClick={addSkill}
                className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] px-3 py-1.5 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </button>
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] pt-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">Experience</h3>
              <button
                type="button"
                onClick={() =>
                  onUpdateResume({
                    ...resume,
                    experience: [
                      ...resume.experience,
                      { role: 'Role Title', company: 'Company Name', location: '', dates: '2024 – Present', bullets: [''] },
                    ],
                  })
                }
                className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                + Add role
              </button>
            </div>
            {resume.experience.map((exp, idx) => (
              <div key={idx} className="space-y-3 border-t border-[#F1F5F9] pt-4 first:border-t-0 first:pt-0">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <input
                    type="text"
                    aria-label="Role title"
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...resume.experience];
                      next[idx] = { ...exp, role: e.target.value };
                      onUpdateResume({ ...resume, experience: next });
                    }}
                    placeholder="Role"
                    className="rounded-md border border-[#CBD5E1] px-3 py-1.5 text-sm font-medium text-[#0F172A]"
                  />
                  <input
                    type="text"
                    aria-label="Company name"
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...resume.experience];
                      next[idx] = { ...exp, company: e.target.value };
                      onUpdateResume({ ...resume, experience: next });
                    }}
                    placeholder="Company"
                    className="rounded-md border border-[#CBD5E1] px-3 py-1.5 text-sm text-[#0F172A]"
                  />
                  <input
                    type="text"
                    aria-label="Employment dates"
                    value={exp.dates}
                    onChange={(e) => {
                      const next = [...resume.experience];
                      next[idx] = { ...exp, dates: e.target.value };
                      onUpdateResume({ ...resume, experience: next });
                    }}
                    placeholder="Dates"
                    className="rounded-md border border-[#CBD5E1] px-3 py-1.5 text-sm text-[#0F172A]"
                  />
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateResume({
                          ...resume,
                          experience: resume.experience.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-xs text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      Remove role
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  aria-label={`Experience bullets for ${exp.role}`}
                  value={exp.bullets.join('\n')}
                  onChange={(e) => {
                    const next = [...resume.experience];
                    next[idx] = {
                      ...exp,
                      bullets: e.target.value.split('\n'),
                    };
                    onUpdateResume({ ...resume, experience: next });
                  }}
                  placeholder="One achievement bullet per line..."
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: AI FEEDBACK & SUGGESTIONS */}
      {tab === 'analysis' && (
        <div className="space-y-6">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
            <label htmlFor="analysis-jd" className="block text-xs font-medium text-[#334155]">
              Optional target job description for tailored AI feedback
            </label>
            <textarea
              id="analysis-jd"
              rows={2}
              value={targetJd}
              onChange={(e) => setTargetJd(e.target.value)}
              placeholder="Paste a target role description here, then click Run AI Analysis..."
              className="mt-1.5 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <section className="rounded-lg border border-[#E2E8F0] bg-white">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    Suggested wording improvements
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-[#64748B]">
                    {analysis.suggestions.length} item(s)
                  </span>
                </div>
                {analysis.suggestions.length === 0 ? (
                  <p className="px-5 py-8 text-sm text-[#64748B]">
                    No pending rewrite suggestions. Run AI Analysis after editing to refresh feedback.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {analysis.suggestions.map((sug) => (
                      <div key={sug.id} className="p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#0F766E]">{sug.section}</span>
                          {sug.accepted ? (
                            <span className="text-xs font-medium text-[#15803D]">Applied</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleApplySuggestion(sug.id)}
                                className="inline-flex items-center gap-1 rounded-md bg-[#0F766E] px-3 py-1 text-xs font-medium text-white hover:bg-[#115E59] cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Apply Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDismissSuggestion(sug.id)}
                                className="rounded-md border border-[#CBD5E1] px-2.5 py-1 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
                              >
                                Dismiss
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                          <div className="rounded-md bg-[#F8F9FA] p-3">
                            <p className="text-xs font-medium text-[#64748B]">Original</p>
                            <p className="mt-1 text-[#475569]">{sug.original}</p>
                          </div>
                          <div className="rounded-md bg-[#F0FDFA] p-3">
                            <p className="text-xs font-medium text-[#0F766E]">Suggested (factual)</p>
                            <p className="mt-1 text-[#0F172A]">{sug.suggested}</p>
                          </div>
                        </div>
                        <p className="text-xs text-[#64748B]">{sug.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  Grammar &amp; clarity findings
                </h3>
                {analysis.grammarIssues.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No spelling or grammar issues flagged.</p>
                ) : (
                  <ul className="divide-y divide-[#E2E8F0]">
                    {analysis.grammarIssues.map((issue, idx) => (
                      <li key={idx} className="py-3 text-sm">
                        <p className="font-medium text-[#0F172A]">{issue.issue}</p>
                        <p className="mt-0.5 text-xs text-[#64748B]">{issue.location}</p>
                        <p className="mt-1 text-xs text-[#334155]">{issue.fix}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <aside className="space-y-6 lg:col-span-4">
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                <p className="text-xs font-medium text-[#64748B]">Editorial readiness score</p>
                <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#0F766E]">
                  {analysis.score} / 100
                </p>
                {analysis.summaryVerdict && (
                  <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                    {analysis.summaryVerdict}
                  </p>
                )}
                <div className="mt-4 space-y-2.5 border-t border-[#E2E8F0] pt-4">
                  {analysis.checks.map((chk, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 text-xs">
                      <span className="text-[#0F172A]">{chk.label}</span>
                      <span
                        className={`font-medium shrink-0 ${
                          chk.status === 'pass'
                            ? 'text-[#15803D]'
                            : chk.status === 'warn'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {chk.status === 'pass' ? 'Pass' : chk.status === 'warn' ? 'Review' : 'Gap'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-[#0F172A]">Missing sections</h4>
                  <ul className="mt-2 space-y-1 text-xs text-[#475569]">
                    {analysis.missingSections.length > 0 ? (
                      analysis.missingSections.map((s, i) => <li key={i}>· {s}</li>)
                    ) : (
                      <li>All standard sections present.</li>
                    )}
                  </ul>
                </div>
                <div className="border-t border-[#E2E8F0] pt-4">
                  <h4 className="text-xs font-semibold text-[#0F172A]">Formatting notes</h4>
                  <ul className="mt-2 space-y-1 text-xs text-[#475569]">
                    {analysis.formattingConcerns.length > 0 ? (
                      analysis.formattingConcerns.map((s, i) => <li key={i}>· {s}</li>)
                    ) : (
                      <li>Clean single-column formatting detected.</li>
                    )}
                  </ul>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* TAB 4: TEMPLATE & EXPORT */}
      {tab === 'preview' && (
        <div className="space-y-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E2E8F0] bg-white px-5 py-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#475569]">Template:</span>
              <button
                type="button"
                onClick={() => onSelectTemplate('classic')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  selectedTemplate === 'classic'
                    ? 'bg-[#0F172A] text-white'
                    : 'border border-[#CBD5E1] text-[#334155] hover:bg-[#F1F5F9]'
                }`}
              >
                Classic Linear
              </button>
              <button
                type="button"
                onClick={() => onSelectTemplate('modern')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  selectedTemplate === 'modern'
                    ? 'bg-[#0F766E] text-white'
                    : 'border border-[#CBD5E1] text-[#334155] hover:bg-[#F1F5F9]'
                }`}
              >
                Modern Executive
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDocxExport}
                disabled={exportingDocx}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {exportingDocx ? 'Generating...' : 'Download DOCX'}
              </button>
              <button
                type="button"
                onClick={() => downloadResumeAsPdf(resume, selectedTemplate)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#115E59] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print
              </button>
            </div>
          </div>

          {/* Printable Live Resume Sheet */}
          <article className="print-document mx-auto max-w-[820px] rounded-lg border border-[#E2E8F0] bg-white p-10 text-[#0F172A]">
            <header
              className={`border-b pb-4 ${
                selectedTemplate === 'modern' ? 'border-[#0F766E]' : 'border-[#0F172A]'
              }`}
            >
              <h1
                className={`font-display text-3xl font-bold tracking-tight ${
                  selectedTemplate === 'modern' ? 'text-[#0F766E]' : 'text-[#0F172A]'
                }`}
              >
                {resume.fullName}
              </h1>
              {resume.headline && (
                <p className="mt-1 text-base text-[#475569]">{resume.headline}</p>
              )}
              <p className="mt-2 text-xs text-[#64748B]">
                {[resume.email, resume.phone, resume.location, resume.linkedin, resume.portfolio]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </header>

            {resume.summary && (
              <section className="mt-6">
                <h2 className={`text-xs font-semibold tracking-wider uppercase ${selectedTemplate === 'modern' ? 'text-[#0F766E]' : 'text-[#0F172A]'}`}>
                  Summary
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#334155]">{resume.summary}</p>
              </section>
            )}

            {resume.skills.length > 0 && (
              <section className="mt-6">
                <h2 className={`text-xs font-semibold tracking-wider uppercase ${selectedTemplate === 'modern' ? 'text-[#0F766E]' : 'text-[#0F172A]'}`}>
                  Skills
                </h2>
                <p className="mt-2 text-sm text-[#334155]">{resume.skills.join(' · ')}</p>
              </section>
            )}

            {resume.experience.length > 0 && (
              <section className="mt-6">
                <h2 className={`text-xs font-semibold tracking-wider uppercase ${selectedTemplate === 'modern' ? 'text-[#0F766E]' : 'text-[#0F172A]'}`}>
                  Experience
                </h2>
                <div className="mt-3 space-y-5">
                  {resume.experience.map((exp, idx) => (
                    <div key={idx}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0F172A]">
                          {exp.role} — {exp.company}
                        </p>
                        <p className="font-mono text-xs tabular-nums text-[#64748B]">
                          {[exp.location, exp.dates].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-[#334155]">
                        {exp.bullets.filter(Boolean).map((b, bi) => (
                          <li key={bi}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {resume.projects.length > 0 && (
              <section className="mt-6">
                <h2 className={`text-xs font-semibold tracking-wider uppercase ${selectedTemplate === 'modern' ? 'text-[#0F766E]' : 'text-[#0F172A]'}`}>
                  Projects
                </h2>
                <div className="mt-3 space-y-3">
                  {resume.projects.map((proj, idx) => (
                    <div key={idx}>
                      <p className="text-sm font-semibold text-[#0F172A]">
                        {proj.name}
                        {proj.stack && (
                          <span className="ml-2 font-normal text-xs text-[#64748B]">
                            {proj.stack}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-sm text-[#334155]">{proj.description}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {resume.education.length > 0 && (
              <section className="mt-6">
                <h2 className={`text-xs font-semibold tracking-wider uppercase ${selectedTemplate === 'modern' ? 'text-[#0F766E]' : 'text-[#0F172A]'}`}>
                  Education
                </h2>
                <div className="mt-2 space-y-2">
                  {resume.education.map((edu, idx) => (
                    <div key={idx} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <p className="font-medium text-[#0F172A]">
                        {edu.degree} — <span className="font-normal text-[#475569]">{edu.institution}</span>
                      </p>
                      <p className="font-mono text-xs tabular-nums text-[#64748B]">
                        {[edu.year, edu.details].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
