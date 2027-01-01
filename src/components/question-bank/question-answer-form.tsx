"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { Check, LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import { questionAnswerResultSchema } from "@/lib/question-bank/content";
import type {
  QuestionAnswerResult,
  QuestionOption,
  QuestionKind,
} from "@/lib/question-bank/types";
import type { getMessages } from "@/lib/i18n/messages";
import { RichContent } from "./rich-content";

type Messages = ReturnType<typeof getMessages>;

type QuestionAnswerFormProps = {
  questionId: string;
  kind: QuestionKind;
  locale: Locale;
  options: QuestionOption[];
  messages: Messages;
};

export function QuestionAnswerForm({
  questionId,
  kind,
  locale,
  options,
  messages,
}: QuestionAnswerFormProps) {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [writtenResponse, setWrittenResponse] = useState("");
  const [result, setResult] = useState<QuestionAnswerResult | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (kind === "mcq" && selectedOption === null) {
      setErrorMessage(messages.question.answerRequired);
      return;
    }
    if (kind !== "mcq" && !writtenResponse.trim()) {
      setErrorMessage(messages.question.responseRequired);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/v1/questions/${questionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          ...(kind === "mcq" ? { optionNumber: selectedOption } : {}),
          ...(kind !== "mcq" ? { writtenResponse } : {}),
        }),
      });

      if (response.status === 401) {
        setErrorMessage(messages.student.signInRequired);
        return;
      }
      if (!response.ok) {
        setErrorMessage(messages.question.submitError);
        return;
      }

      const payload: unknown = await response.json();
      const parsed = questionAnswerResultSchema.safeParse(payload);
      if (!parsed.success) {
        setErrorMessage(messages.question.submitError);
        return;
      }
      setResult(parsed.data);
    } catch {
      setErrorMessage(messages.question.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  const canAnswerMcq = options.length === 5;

  return (
    <section
      aria-labelledby="answer-panel-title"
      className="border-border bg-surface rounded-2xl border p-5 sm:p-7"
    >
      <h2
        className="text-foreground text-lg font-semibold tracking-tight"
        id="answer-panel-title"
      >
        {kind === "mcq"
          ? messages.question.chooseAnswer
          : messages.question.yourAnswer}
      </h2>

      {kind === "mcq" ? (
        canAnswerMcq ? (
          <fieldset className="mt-4 space-y-2">
            <legend className="sr-only">
              {messages.question.chooseAnswer}
            </legend>
            {options.map((option) => (
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors sm:p-4 ${
                  selectedOption === option.optionNumber
                    ? "border-accent bg-accent-soft"
                    : "border-border hover:bg-surface-raised"
                }`}
                key={option.optionNumber}
              >
                <input
                  checked={selectedOption === option.optionNumber}
                  className="accent-accent mt-1 size-4"
                  name="answer-option"
                  onChange={() => setSelectedOption(option.optionNumber)}
                  type="radio"
                  value={option.optionNumber}
                />
                <span className="bg-surface-raised text-foreground flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold">
                  {option.optionNumber}
                </span>
                <span className="min-w-0 flex-1">
                  <RichContent blocks={option.contentBlocks} />
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <p className="text-muted mt-3 text-sm">
            {messages.question.noOptions}
          </p>
        )
      ) : (
        <>
          <label className="sr-only" htmlFor={`response-${questionId}`}>
            {messages.question.yourAnswer}
          </label>
          <textarea
            className="border-border bg-background text-foreground placeholder:text-muted focus-visible:outline-accent mt-4 min-h-32 w-full resize-y rounded-xl border px-4 py-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
            id={`response-${questionId}`}
            onChange={(event) => setWrittenResponse(event.target.value)}
            placeholder={messages.question.writeAnswer}
            value={writtenResponse}
          />
          <p className="text-muted mt-2 text-xs leading-5">
            {messages.question.paperTwoNote}
          </p>
        </>
      )}

      {errorMessage ? (
        <div className="mt-3" role="alert">
          <p className="text-error text-sm font-medium">{errorMessage}</p>
          {errorMessage === messages.student.signInRequired ? (
            <Link
              className="text-accent mt-1 inline-block text-sm font-semibold underline underline-offset-4"
              href={`/${locale}/login`}
            >
              {messages.student.signIn}
            </Link>
          ) : null}
        </div>
      ) : null}

      {!result ? (
        <form className="mt-5" onSubmit={submitAnswer}>
          <Button
            disabled={isSubmitting || (kind === "mcq" && !canAnswerMcq)}
            type="submit"
          >
            {isSubmitting ? (
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin"
                size={17}
              />
            ) : null}
            {kind === "mcq"
              ? messages.question.submitAnswer
              : messages.question.showSolution}
          </Button>
        </form>
      ) : (
        <div className="border-border mt-6 space-y-5 border-t pt-5">
          {result.isCorrect !== null ? (
            <p
              aria-live="polite"
              className={`flex items-center gap-2 font-semibold ${
                result.isCorrect ? "text-success" : "text-error"
              }`}
              role="status"
            >
              {result.isCorrect ? (
                <Check aria-hidden="true" size={18} />
              ) : (
                <X aria-hidden="true" size={18} />
              )}
              {result.isCorrect
                ? messages.question.correct
                : messages.question.incorrect}
              {result.correctOptionNumber !== null
                ? ` · ${messages.question.correctAnswer}: ${result.correctOptionNumber}`
                : ""}
            </p>
          ) : null}
          {result.answerData.length ? (
            <div>
              <h3 className="text-foreground mb-2 font-semibold">
                {messages.question.correctAnswer}
              </h3>
              <RichContent blocks={result.answerData} />
            </div>
          ) : null}
          {result.solutionBlocks.length ? (
            <div>
              <h3 className="text-foreground mb-2 font-semibold">
                {kind === "mcq"
                  ? messages.question.explanation
                  : messages.question.workedSolution}
              </h3>
              <RichContent blocks={result.solutionBlocks} />
            </div>
          ) : null}
          {result.markingSchemeBlocks.length ? (
            <div>
              <h3 className="text-foreground mb-2 font-semibold">
                {messages.question.markingScheme}
              </h3>
              <RichContent blocks={result.markingSchemeBlocks} />
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
