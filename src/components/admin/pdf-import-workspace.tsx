"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  FileUp,
  LoaderCircle,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type ImportJobSummary = {
  id: string;
  subject_slug: string;
  exam_year: number;
  paper_number: number;
  locale_code: string;
  extraction_method: string;
  status: string;
  source_filename: string;
  source_reference: string;
  extracted_count: number;
  verified_count: number;
  created_at: string;
};

type CandidateItem = {
  id: string;
  question_number: string;
  kind: string;
  marks: number | null;
  stem_text: string;
  options_json: unknown;
  has_diagram_hint: boolean;
  has_table_hint: boolean;
  correct_option_number: number | null;
  explanation_text: string | null;
  confidence_score: number;
  review_status: string;
  published_question_id?: string | null;
};

export function PdfImportWorkspace({
  initialJobs,
}: {
  initialJobs: ImportJobSummary[];
}) {
  const [jobs, setJobs] = useState<ImportJobSummary[]>(initialJobs);
  const [subjectSlug, setSubjectSlug] = useState("physics");
  const [examYear, setExamYear] = useState(2024);
  const [paperNumber, setPaperNumber] = useState(1);
  const [localeCode, setLocaleCode] = useState<"" | "en" | "ta">("");
  const [extractionMethod, setExtractionMethod] = useState<
    "pdf_text" | "ocr" | "hybrid"
  >("pdf_text");
  const [sourceFilename, setSourceFilename] = useState("");
  const [sourceReference, setSourceReference] = useState("");
  const [rawText, setRawText] = useState("");
  const [answerKeyText, setAnswerKeyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStem, setEditStem] = useState("");
  const [editOption, setEditOption] = useState<number | "">("");
  const [editExplanation, setEditExplanation] = useState("");

  async function handleTextFileUpload(file: File) {
    setSourceFilename(file.name);
    if (
      file.type === "text/plain" ||
      file.name.endsWith(".txt") ||
      file.name.endsWith(".md")
    ) {
      const text = await file.text();
      setRawText(text);
    } else {
      setError(
        "For scanned or binary PDFs, run OCR/text extraction or paste the extracted paper text below. Reference PDFs can also be archived per paper.",
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/admin/import/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectSlug,
          examYear,
          paperNumber,
          localeCode: localeCode || undefined,
          extractionMethod,
          sourceFilename:
            sourceFilename || `${subjectSlug}-${examYear}-p${paperNumber}.pdf`,
          sourceReference:
            sourceReference ||
            `DOE GCE A/L ${examYear} ${subjectSlug} Paper ${paperNumber}`,
          rawText,
          answerKeyText: answerKeyText || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Import failed.");
        return;
      }
      setJobs((prev) => [data.job, ...prev]);
      setSuccessMsg(
        `Segmented ${data.extractedCount} question candidate(s) as 'imported' (pending human verification — never auto-published).`,
      );
      setRawText("");
      setAnswerKeyText("");
    } catch {
      setError("Network error while creating import job.");
    } finally {
      setBusy(false);
    }
  }

  async function loadCandidates(jobId: string) {
    setSelectedJobId(jobId);
    setLoadingCandidates(true);
    try {
      const res = await fetch(`/api/admin/import/jobs/${jobId}`);
      if (res.ok) {
        const data = await res.json();
        setCandidates(data.candidates ?? []);
      }
    } finally {
      setLoadingCandidates(false);
    }
  }

  async function promoteCandidate(candidateId: string) {
    setError("");
    const res = await fetch(
      `/api/admin/import/candidates/${candidateId}/promote`,
      { method: "POST" },
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Promotion failed.");
      return;
    }
    setCandidates((prev) =>
      prev.map((c) =>
        c.id === candidateId
          ? {
              ...c,
              review_status: "published",
              published_question_id: data.questionId,
            }
          : c,
      ),
    );
    setSuccessMsg(
      `Promoted candidate to question bank as Draft (ID: ${data.questionId}). Review & publish from Questions.`,
    );
  }

  function startEdit(c: CandidateItem) {
    setEditingId(c.id);
    setEditStem(c.stem_text);
    setEditOption(c.correct_option_number ?? "");
    setEditExplanation(c.explanation_text ?? "");
  }

  async function saveEdit(candidateId: string) {
    const res = await fetch(`/api/admin/import/candidates/${candidateId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stemText: editStem,
        correctOptionNumber: editOption === "" ? null : Number(editOption),
        explanationText: editExplanation || null,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? data.candidate : c)),
      );
      setEditingId(null);
    } else {
      setError("Could not save candidate edits.");
    }
  }
  async function updateCandidateStatus(
    candidateId: string,
    reviewStatus: "pending_review" | "approved" | "rejected",
  ) {
    const res = await fetch(`/api/admin/import/candidates/${candidateId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewStatus }),
    });
    if (res.ok) {
      const data = await res.json();
      setCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? data.candidate : c)),
      );
    }
  }

  return (
    <div className="space-y-8">
      <form
        className="border-border bg-surface space-y-5 rounded-2xl border p-6"
        onSubmit={handleSubmit}
      >
        <div className="flex items-center gap-2">
          <FileUp className="text-accent" size={20} />
          <h2 className="text-lg font-semibold">
            New Past-Paper Ingestion Job
          </h2>
        </div>
        <p className="text-muted text-sm">
          Imported questions always enter the staging queue as{" "}
          <code className="bg-surface-raised rounded px-1.5 py-0.5 text-xs">
            imported
          </code>{" "}
          and require human verification before approval or publication.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Subject</span>
            <select
              className="border-border bg-background w-full rounded-xl border px-3 py-2"
              value={subjectSlug}
              onChange={(e) => setSubjectSlug(e.target.value)}
            >
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="combined-mathematics">Combined Mathematics</option>
              <option value="pure-mathematics">Pure Mathematics</option>
              <option value="applied-mathematics">Applied Mathematics</option>
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium">Examination Year</span>
            <input
              className="border-border bg-background w-full rounded-xl border px-3 py-2"
              max={2030}
              min={1980}
              type="number"
              value={examYear}
              onChange={(e) => setExamYear(Number(e.target.value))}
            />
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium">Paper Number</span>
            <select
              className="border-border bg-background w-full rounded-xl border px-3 py-2"
              value={paperNumber}
              onChange={(e) => setPaperNumber(Number(e.target.value))}
            >
              <option value={1}>Paper 1 (MCQ)</option>
              <option value={2}>Paper 2 (Structured / Essay)</option>
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium">Medium (auto-detect if blank)</span>
            <select
              className="border-border bg-background w-full rounded-xl border px-3 py-2"
              value={localeCode}
              onChange={(e) =>
                setLocaleCode(e.target.value as "" | "en" | "ta")
              }
            >
              <option value="">Auto-detect</option>
              <option value="en">English</option>
              <option value="ta">Tamil (தமிழ்)</option>
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Extraction Method</span>
            <select
              className="border-border bg-background w-full rounded-xl border px-3 py-2"
              value={extractionMethod}
              onChange={(e) =>
                setExtractionMethod(
                  e.target.value as "pdf_text" | "ocr" | "hybrid",
                )
              }
            >
              <option value="pdf_text">PDF Text Extraction</option>
              <option value="ocr">OCR (Scanned Document)</option>
              <option value="hybrid">Hybrid (Text + OCR)</option>
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Source Filename</span>
            <input
              className="border-border bg-background w-full rounded-xl border px-3 py-2"
              placeholder="e.g. doe-2024-physics-p1-en.pdf"
              value={sourceFilename}
              onChange={(e) => setSourceFilename(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Official Source Reference</span>
            <input
              className="border-border bg-background w-full rounded-xl border px-3 py-2"
              placeholder="e.g. Department of Examinations SL 2024"
              required
              value={sourceReference}
              onChange={(e) => setSourceReference(e.target.value)}
            />
          </label>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">
              Extracted Paper Text (or upload .txt/.md OCR output)
            </span>
            <input
              accept=".txt,.md,.pdf"
              className="text-xs"
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleTextFileUpload(file);
              }}
            />
          </div>
          <textarea
            className="border-border bg-background min-h-44 w-full rounded-xl border p-3 font-mono text-xs"
            placeholder={
              "1. Question stem with $LaTeX$...\n(1) Option 1\n(2) Option 2\n(3) Option 3\n(4) Option 4\n(5) Option 5"
            }
            required
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
        </div>

        <label className="block space-y-1 text-sm">
          <span className="font-medium">
            Official Marking Scheme Answer Key (optional, e.g. 1. (3) 2. (1))
          </span>
          <textarea
            className="border-border bg-background min-h-20 w-full rounded-xl border p-3 font-mono text-xs"
            placeholder="1. (3)&#10;2. (5)&#10;3. (2)"
            value={answerKeyText}
            onChange={(e) => setAnswerKeyText(e.target.value)}
          />
        </label>

        {error ? (
          <p className="text-error flex items-center gap-2 text-sm">
            <AlertTriangle size={16} />
            {error}
          </p>
        ) : null}
        {successMsg ? (
          <p className="text-success flex items-center gap-2 text-sm">
            <CheckCircle2 size={16} />
            {successMsg}
          </p>
        ) : null}

        <Button disabled={busy} type="submit">
          {busy ? (
            <>
              <LoaderCircle className="mr-2 animate-spin" size={16} />
              Segmenting paper…
            </>
          ) : (
            "Run Segmentation & Stage Questions"
          )}
        </Button>
      </form>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Recent Import Jobs</h2>
        {jobs.length === 0 ? (
          <p className="text-muted text-sm">No import jobs recorded yet.</p>
        ) : (
          <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-raised text-muted text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Subject / Year</th>
                  <th className="px-4 py-3">Medium</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Extracted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td className="px-4 py-3 font-medium capitalize">
                      {job.subject_slug} · {job.exam_year} P{job.paper_number}
                    </td>
                    <td className="px-4 py-3 uppercase">{job.locale_code}</td>
                    <td className="text-muted px-4 py-3 text-xs">
                      {job.source_reference}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {job.extracted_count}
                    </td>
                    <td className="px-4 py-3 capitalize">{job.status}</td>
                    <td className="px-4 py-3">
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        onClick={() => void loadCandidates(job.id)}
                      >
                        Review candidates
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedJobId ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">
            Segmented Candidates for Review
          </h2>
          {loadingCandidates ? (
            <p className="text-muted text-sm">Loading candidates…</p>
          ) : candidates.length === 0 ? (
            <p className="text-muted text-sm">
              No candidates found for this job.
            </p>
          ) : (
            <div className="space-y-3">
              {candidates.map((c) => (
                <div
                  className="border-border bg-surface space-y-2 rounded-2xl border p-4"
                  key={c.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span>Q{c.question_number}</span>
                      <span className="bg-surface-raised rounded px-2 py-0.5 text-xs uppercase">
                        {c.kind}
                      </span>
                      <span className="text-muted text-xs">
                        Confidence:{" "}
                        {Math.round(Number(c.confidence_score) * 100)}%
                      </span>
                      {c.has_diagram_hint ? (
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">
                          Diagram needed
                        </span>
                      ) : null}
                      {c.correct_option_number ? (
                        <span className="text-success text-xs">
                          Key: ({c.correct_option_number})
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-muted text-xs uppercase">
                        {c.review_status}
                      </span>
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        onClick={() => startEdit(c)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        onClick={() =>
                          void updateCandidateStatus(c.id, "pending_review")
                        }
                      >
                        Send to review
                      </Button>
                      <Button
                        size="sm"
                        type="button"
                        onClick={() =>
                          void updateCandidateStatus(c.id, "approved")
                        }
                      >
                        Approve
                      </Button>
                      {c.review_status === "approved" &&
                      !c.published_question_id ? (
                        <Button
                          size="sm"
                          type="button"
                          variant="outline"
                          onClick={() => void promoteCandidate(c.id)}
                        >
                          Promote to Draft
                        </Button>
                      ) : null}
                      {c.published_question_id ? (
                        <Link
                          className="text-accent text-xs font-semibold hover:underline"
                          href={`/admin/questions/${c.published_question_id}`}
                        >
                          Open Draft →
                        </Link>
                      ) : null}
                    </div>
                  </div>
                  {editingId === c.id ? (
                    <div className="border-border bg-background space-y-3 rounded-xl border p-3">
                      <textarea
                        className="border-border bg-surface min-h-24 w-full rounded-lg border p-2 font-mono text-xs"
                        value={editStem}
                        onChange={(e) => setEditStem(e.target.value)}
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-xs font-medium">
                          Correct Option (1–5)
                          <input
                            className="border-border bg-surface mt-1 w-full rounded-lg border px-2 py-1.5"
                            max={5}
                            min={1}
                            type="number"
                            value={editOption}
                            onChange={(e) =>
                              setEditOption(
                                e.target.value ? Number(e.target.value) : "",
                              )
                            }
                          />
                        </label>
                        <label className="text-xs font-medium">
                          Explanation
                          <input
                            className="border-border bg-surface mt-1 w-full rounded-lg border px-2 py-1.5"
                            value={editExplanation}
                            onChange={(e) => setEditExplanation(e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          type="button"
                          onClick={() => void saveEdit(c.id)}
                        >
                          Save changes
                        </Button>
                        <Button
                          size="sm"
                          type="button"
                          variant="outline"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm whitespace-pre-wrap">{c.stem_text}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
