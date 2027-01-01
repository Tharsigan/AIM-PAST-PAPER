"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  LoaderCircle,
} from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { RichContent } from "@/components/question-bank/rich-content";
import { questionAnswerResultSchema } from "@/lib/question-bank/content";
import type { ContentBlock } from "@/lib/question-bank/content";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";
import {
  formatRemainingTime,
  getRemainingSeconds,
} from "@/lib/student/exam-time";

type ExamQuestion = {
  id: string;
  slug: string;
  questionNumber: string;
  kind: "mcq" | "structured" | "essay";
  marks: number | null;
  contentBlocks: ContentBlock[];
  options: Array<{ optionNumber: number; contentBlocks: ContentBlock[] }>;
};

type SavedAnswer = {
  questionId: string;
  selectedOption: number | null;
  writtenResponse: string | null;
};

type ExamAttempt = {
  id: string;
  locale_code: Locale;
  deadline_at: string;
  submitted_at: string | null;
  objective_earned_marks: number | null;
  objective_available_marks: number | null;
  manual_question_count: number | null;
};

const submissionSchema = z.object({
  attemptId: z.uuid(),
  submittedAt: z.iso.datetime(),
  objectiveEarnedMarks: z.number(),
  objectiveAvailableMarks: z.number(),
  manualQuestionCount: z.number().int(),
  manualAssessmentRequired: z.boolean(),
});

export function ExamWorkspace({
  initialAttempt,
  initialAnswers,
  questions,
  locale,
  messages,
}: {
  initialAttempt: ExamAttempt;
  initialAnswers: SavedAnswer[];
  questions: ExamQuestion[];
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
}) {
  const [attempt, setAttempt] = useState(initialAttempt);
  const [answers, setAnswers] = useState<Record<string, SavedAnswer>>(
    Object.fromEntries(
      initialAnswers.map((answer) => [answer.questionId, answer]),
    ),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remaining, setRemaining] = useState(
    getRemainingSeconds(initialAttempt.deadline_at),
  );
  const [busy, setBusy] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<{
    questionId: string;
    result: z.infer<typeof questionAnswerResultSchema>;
  } | null>(null);
  const [reviewError, setReviewError] = useState<{
    questionId: string;
    message: string;
  } | null>(null);
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [reviewFilter, setReviewFilter] = useState<
    "all" | "marked" | "unanswered"
  >("all");
  const submitting = useRef(false);
  const saveQueue = useRef(new Map<string, Promise<boolean>>());
  const currentQuestion = questions[currentIndex];
  const submitted = Boolean(attempt.submitted_at);

  const saveAnswer = useCallback(
    async (answer: SavedAnswer) => {
      const previous = saveQueue.current.get(answer.questionId);
      const pending = (previous ?? Promise.resolve(true))
        .catch(() => false)
        .then(async () => {
          setSaveStatus("saving");
          const response = await fetch(`/api/v1/exams/${attempt.id}/answers`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              questionId: answer.questionId,
              optionNumber: answer.selectedOption,
              writtenResponse: answer.writtenResponse,
            }),
          });
          if (!response.ok) {
            if (response.status === 409) return false;
            throw new Error("The answer could not be saved.");
          }
          setSaveStatus("saved");
          return true;
        });
      saveQueue.current.set(answer.questionId, pending);
      try {
        return await pending;
      } finally {
        if (saveQueue.current.get(answer.questionId) === pending) {
          saveQueue.current.delete(answer.questionId);
        }
      }
    },
    [attempt.id],
  );

  const submitExam = useCallback(
    async (automatic: boolean) => {
      if (submitting.current || submitted) return;
      submitting.current = true;
      setBusy(true);
      setError("");
      try {
        for (const question of questions) {
          const answer = answers[question.id];
          if (
            !answer ||
            (answer.selectedOption === null && !answer.writtenResponse?.trim())
          ) {
            continue;
          }
          await saveAnswer(answer);
        }

        const response = await fetch(`/api/v1/exams/${attempt.id}/submit`, {
          method: "POST",
        });
        const payload: unknown = await response.json();
        const parsed = submissionSchema.safeParse(payload);
        if (!response.ok || !parsed.success) {
          throw new Error("The examination could not be submitted.");
        }
        setAttempt((current) => ({
          ...current,
          submitted_at: parsed.data.submittedAt,
          objective_earned_marks: parsed.data.objectiveEarnedMarks,
          objective_available_marks: parsed.data.objectiveAvailableMarks,
          manual_question_count: parsed.data.manualQuestionCount,
        }));
        setConfirming(false);
      } catch {
        setError(
          automatic
            ? messages.student.examUnavailable
            : messages.student.profileError,
        );
        submitting.current = false;
      } finally {
        setBusy(false);
      }
    },
    [
      answers,
      attempt.id,
      messages.student.examUnavailable,
      messages.student.profileError,
      questions,
      saveAnswer,
      submitted,
    ],
  );

  useEffect(() => {
    if (submitted) return;
    const timer = window.setInterval(() => {
      const next = getRemainingSeconds(attempt.deadline_at);
      setRemaining(next);
      if (next === 0) void submitExam(true);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [attempt.deadline_at, submitExam, submitted]);

  useEffect(() => {
    const answer = currentQuestion ? answers[currentQuestion.id] : undefined;
    if (
      submitted ||
      currentQuestion?.kind === "mcq" ||
      !answer?.writtenResponse?.trim()
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void saveAnswer(answer).catch(() =>
        setError(messages.student.examUnavailable),
      );
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    answers,
    currentQuestion,
    messages.student.examUnavailable,
    saveAnswer,
    submitted,
  ]);

  useEffect(() => {
    if (!submitted || !currentQuestion) return;
    let active = true;
    const saved = answers[currentQuestion.id];
    void fetch(`/api/v1/questions/${currentQuestion.id}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locale,
        examAttemptId: attempt.id,
        ...(currentQuestion.kind === "mcq"
          ? { optionNumber: saved?.selectedOption ?? 1 }
          : {}),
      }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Answer review is unavailable.");
        const parsed = questionAnswerResultSchema.safeParse(
          await response.json(),
        );
        if (!parsed.success) throw new Error("Answer review is invalid.");
        if (active) {
          setReview({ questionId: currentQuestion.id, result: parsed.data });
        }
      })
      .catch(() => {
        if (active) {
          setReviewError({
            questionId: currentQuestion.id,
            message: messages.student.examUnavailable,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [
    answers,
    attempt.id,
    currentQuestion,
    locale,
    messages.student.examUnavailable,
    submitted,
  ]);

  const currentReview =
    review?.questionId === currentQuestion?.id ? review.result : null;
  const currentReviewError =
    reviewError?.questionId === currentQuestion?.id
      ? reviewError.message
      : null;

  function updateAnswer(answer: SavedAnswer) {
    setAnswers((current) => ({ ...current, [answer.questionId]: answer }));
  }

  async function saveCurrentAnswer() {
    if (!currentQuestion || submitted) return;
    const answer = answers[currentQuestion.id];
    if (!answer) return;
    try {
      const saved = await saveAnswer(answer);
      if (!saved) {
        setError(messages.student.examUnavailable);
        return;
      }
      setError("");
    } catch {
      setError(messages.student.examUnavailable);
    }
  }

  const timerText = formatRemainingTime(remaining);
  const answeredCount = questions.filter((q) => {
    const a = answers[q.id];
    return Boolean(a?.selectedOption || a?.writtenResponse?.trim());
  }).length;
  const markedCount = questions.filter((q) => flaggedIds[q.id]).length;
  const percentage =
    attempt.objective_available_marks && attempt.objective_available_marks > 0
      ? Math.round(
          ((attempt.objective_earned_marks ?? 0) /
            attempt.objective_available_marks) *
            100,
        )
      : 0;

  function toggleFlag(questionId: string) {
    setFlaggedIds((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  }

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <section className="min-w-0">
        <div className="border-border bg-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
          <div>
            <p className="text-muted text-xs font-semibold">
              {messages.paper.questionLabel.replace(
                "{number}",
                currentQuestion?.questionNumber ?? "",
              )}
            </p>
            <p className="text-foreground mt-1 font-semibold">
              {currentQuestion?.kind === "mcq"
                ? messages.student.mcq
                : currentQuestion?.kind === "essay"
                  ? messages.student.essay
                  : messages.student.structured}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!submitted && currentQuestion ? (
              <Button
                aria-pressed={Boolean(flaggedIds[currentQuestion.id])}
                onClick={() => toggleFlag(currentQuestion.id)}
                size="sm"
                type="button"
                variant={flaggedIds[currentQuestion.id] ? "primary" : "outline"}
              >
                <Flag aria-hidden="true" size={14} />
                {flaggedIds[currentQuestion.id]
                  ? messages.student.markedForReview
                  : messages.student.markForReview}
              </Button>
            ) : null}
            {submitted ? (
              <span className="text-success inline-flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 aria-hidden="true" size={18} />
                {messages.student.examSubmitted}
              </span>
            ) : (
              <div
                aria-live="off"
                className="text-foreground font-mono text-lg font-bold tabular-nums"
              >
                {messages.student.timeRemaining}: {timerText}
              </div>
            )}
          </div>
        </div>

        {currentQuestion ? (
          <article className="border-border bg-surface mt-4 rounded-2xl border p-5 sm:p-7">
            {currentQuestion.marks !== null ? (
              <p className="text-muted mb-4 text-sm">
                {messages.question.marks.replace(
                  "{marks}",
                  String(currentQuestion.marks),
                )}
              </p>
            ) : null}
            <RichContent blocks={currentQuestion.contentBlocks} />
            {currentQuestion.kind === "mcq" ? (
              <fieldset className="mt-6 space-y-2">
                <legend className="sr-only">{messages.student.mcq}</legend>
                {currentQuestion.options.map((option) => (
                  <label
                    className={`border-border flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${
                      answers[currentQuestion.id]?.selectedOption ===
                      option.optionNumber
                        ? "border-accent bg-accent-soft"
                        : "hover:bg-surface-raised"
                    }`}
                    key={option.optionNumber}
                  >
                    <input
                      checked={
                        answers[currentQuestion.id]?.selectedOption ===
                        option.optionNumber
                      }
                      className="accent-accent mt-1 size-4"
                      disabled={submitted || busy}
                      name={`exam-${currentQuestion.id}`}
                      onChange={() => {
                        const answer = {
                          questionId: currentQuestion.id,
                          selectedOption: option.optionNumber,
                          writtenResponse: null,
                        };
                        updateAnswer(answer);
                        void saveAnswer(answer).catch(() =>
                          setError(messages.student.examUnavailable),
                        );
                      }}
                      type="radio"
                    />
                    <span className="min-w-0 flex-1">
                      <RichContent blocks={option.contentBlocks} />
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <label className="mt-6 block space-y-2 text-sm font-semibold">
                {messages.question.yourAnswer}
                <textarea
                  className="border-border bg-background min-h-40 w-full rounded-xl border p-3 font-normal"
                  disabled={submitted || busy}
                  onBlur={() => void saveCurrentAnswer()}
                  onChange={(event) =>
                    updateAnswer({
                      questionId: currentQuestion.id,
                      selectedOption: null,
                      writtenResponse: event.target.value,
                    })
                  }
                  placeholder={messages.question.writeAnswer}
                  value={answers[currentQuestion.id]?.writtenResponse ?? ""}
                />
              </label>
            )}

            {submitted ? (
              <div className="border-border mt-6 space-y-4 border-t pt-5">
                {currentQuestion.kind === "mcq" &&
                answers[currentQuestion.id]?.selectedOption ? (
                  <p
                    className={
                      currentReview?.isCorrect
                        ? "text-success font-semibold"
                        : "text-error font-semibold"
                    }
                  >
                    {currentReview
                      ? currentReview.isCorrect
                        ? messages.question.correct
                        : messages.question.incorrect
                      : messages.status.loading}
                  </p>
                ) : null}
                {currentReview ? (
                  <>
                    {currentReview.correctOptionNumber !== null ? (
                      <p className="text-foreground text-sm font-semibold">
                        {messages.question.correctAnswer}:{" "}
                        {currentReview.correctOptionNumber}
                      </p>
                    ) : null}
                    {currentReview.solutionBlocks.length ? (
                      <div>
                        <h3 className="text-foreground mb-2 font-semibold">
                          {messages.question.workedSolution}
                        </h3>
                        <RichContent blocks={currentReview.solutionBlocks} />
                      </div>
                    ) : null}
                    {currentReview.markingSchemeBlocks.length ? (
                      <div>
                        <h3 className="text-foreground mb-2 font-semibold">
                          {messages.question.markingScheme}
                        </h3>
                        <RichContent
                          blocks={currentReview.markingSchemeBlocks}
                        />
                      </div>
                    ) : null}
                  </>
                ) : currentReviewError ? (
                  <p className="text-error text-sm" role="alert">
                    {currentReviewError}
                  </p>
                ) : null}
                {currentQuestion.kind !== "mcq" ? (
                  <p className="text-muted text-sm leading-6">
                    {messages.student.manualReview}
                  </p>
                ) : null}
              </div>
            ) : null}
          </article>
        ) : null}

        {error ? (
          <p className="text-error mt-3 text-sm" role="alert">
            {error}
          </p>
        ) : null}
        {!submitted && saveStatus !== "idle" ? (
          <p aria-live="polite" className="text-muted mt-2 text-xs">
            {saveStatus === "saving"
              ? messages.student.saving
              : messages.student.saved}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap justify-between gap-3">
          <Button
            disabled={currentIndex === 0 || busy}
            onClick={() => setCurrentIndex((index) => index - 1)}
            type="button"
            variant="outline"
          >
            <ChevronLeft aria-hidden="true" size={17} />
            {messages.question.previousQuestion}
          </Button>
          {!submitted ? (
            <Button
              disabled={busy}
              onClick={() => setConfirming(true)}
              type="button"
            >
              {busy ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin"
                  size={17}
                />
              ) : null}
              {messages.student.submitExam}
            </Button>
          ) : null}
          <Button
            disabled={currentIndex >= questions.length - 1 || busy}
            onClick={() => setCurrentIndex((index) => index + 1)}
            type="button"
            variant="outline"
          >
            {messages.question.nextQuestion}
            <ChevronRight aria-hidden="true" size={17} />
          </Button>
        </div>

        {confirming ? (
          <div
            aria-labelledby="submit-confirm-title"
            aria-modal="true"
            className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
            role="dialog"
          >
            <div className="border-border bg-surface w-full max-w-md rounded-2xl border p-6 shadow-xl">
              <h2
                className="text-foreground text-lg font-semibold"
                id="submit-confirm-title"
              >
                {messages.student.submitExam}
              </h2>
              <p className="text-muted mt-2 text-sm leading-6">
                {messages.student.confirmSubmit}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  onClick={() => setConfirming(false)}
                  type="button"
                  variant="outline"
                >
                  {messages.student.cancel}
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => void submitExam(false)}
                  type="button"
                >
                  {messages.student.submitExam}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <aside className="border-border bg-surface h-fit space-y-4 rounded-2xl border p-4 lg:sticky lg:top-24">
        {submitted ? (
          <div className="border-border space-y-2 border-b pb-4">
            <h2 className="text-foreground font-semibold">
              {messages.student.objectiveScore}
            </h2>
            <div className="flex items-baseline justify-between">
              <p className="text-foreground text-2xl font-bold tabular-nums">
                {attempt.objective_earned_marks ?? 0} /{" "}
                {attempt.objective_available_marks ?? 0}
              </p>
              <span className="text-accent text-lg font-bold tabular-nums">
                {percentage}%
              </span>
            </div>
            <p className="text-muted text-xs">
              {answeredCount} / {questions.length} answered ·{" "}
              {questions.length - answeredCount} {messages.student.unanswered}
            </p>
            {attempt.manual_question_count ? (
              <p className="text-muted text-xs leading-5">
                {messages.student.manualReview}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-1 pt-2">
              <button
                className={`rounded-lg px-2 py-1 text-xs font-medium ${reviewFilter === "all" ? "bg-accent text-accent-foreground" : "bg-surface-raised text-muted"}`}
                onClick={() => setReviewFilter("all")}
                type="button"
              >
                {messages.student.reviewAll}
              </button>
              <button
                className={`rounded-lg px-2 py-1 text-xs font-medium ${reviewFilter === "marked" ? "bg-accent text-accent-foreground" : "bg-surface-raised text-muted"}`}
                onClick={() => setReviewFilter("marked")}
                type="button"
              >
                {messages.student.reviewMarked.replace(
                  "{count}",
                  String(markedCount),
                )}
              </button>
            </div>
          </div>
        ) : null}
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-foreground font-semibold">
              {messages.question.questionNavigation}
            </h2>
            <span className="text-muted text-xs tabular-nums">
              {answeredCount}/{questions.length}
            </span>
          </div>
          <ol className="mt-3 grid grid-cols-5 gap-2">
            {questions
              .map((question, index) => ({ question, index }))
              .filter(({ question }) => {
                if (!submitted || reviewFilter === "all") return true;
                if (reviewFilter === "marked")
                  return Boolean(flaggedIds[question.id]);
                const a = answers[question.id];
                return !(a?.selectedOption || a?.writtenResponse?.trim());
              })
              .map(({ question, index }) => {
                const isAnswered = Boolean(
                  answers[question.id]?.selectedOption ||
                  answers[question.id]?.writtenResponse?.trim(),
                );
                const isFlagged = Boolean(flaggedIds[question.id]);
                return (
                  <li key={question.id}>
                    <button
                      aria-current={index === currentIndex ? "step" : undefined}
                      aria-label={messages.paper.questionLabel.replace(
                        "{number}",
                        question.questionNumber,
                      )}
                      className={`min-h-10 w-full rounded-lg border text-sm font-semibold transition-colors ${
                        index === currentIndex
                          ? "border-accent bg-accent text-accent-foreground"
                          : isFlagged
                            ? "text-foreground border-amber-500 bg-amber-500/15"
                            : isAnswered
                              ? "border-border bg-accent-soft text-foreground"
                              : "border-border bg-background text-muted"
                      }`}
                      onClick={() => setCurrentIndex(index)}
                      type="button"
                    >
                      {question.questionNumber}
                    </button>
                  </li>
                );
              })}
          </ol>
        </div>
      </aside>
    </div>
  );
}
