import Link from "next/link";
import { ArrowUpRight, CircleDashed } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatMessage } from "@/lib/i18n/format";
import type { PaperSummary, QuestionListItem } from "@/lib/question-bank/types";
import type { getMessages } from "@/lib/i18n/messages";

type Messages = ReturnType<typeof getMessages>;

type PaperQuestionListProps = {
  locale: Locale;
  paper: PaperSummary;
  questions: QuestionListItem[];
  messages: Messages;
};

export function PaperQuestionList({
  locale,
  paper,
  questions,
  messages,
}: PaperQuestionListProps) {
  const paperHref = `/${locale}/${paper.subjectSlug}/${paper.examYear}/paper-${paper.paperNumber}`;
  const roots = questions.filter((question) => !question.parentQuestionId);
  const childrenByParentId = new Map<string, QuestionListItem[]>();

  questions.forEach((question) => {
    if (question.parentQuestionId) {
      const children = childrenByParentId.get(question.parentQuestionId) ?? [];
      children.push(question);
      childrenByParentId.set(question.parentQuestionId, children);
    }
  });

  if (!questions.length) {
    return (
      <p className="border-border text-muted rounded-2xl border border-dashed px-5 py-7 text-sm leading-6">
        {messages.paper.noQuestions}
      </p>
    );
  }

  return (
    <ol className="divide-border border-border bg-surface divide-y rounded-2xl border">
      {roots.map((question) => {
        const children = childrenByParentId.get(question.id) ?? [];
        return (
          <li className="p-3 sm:p-4" key={question.id}>
            <QuestionRow
              href={`${paperHref}/${question.slug}`}
              locale={locale}
              messages={messages}
              question={question}
            />
            {children.length ? (
              <ol className="border-border mt-2 space-y-1 border-l pl-3 sm:ml-6 sm:pl-4">
                {children.map((child) => (
                  <li key={child.id}>
                    <QuestionRow
                      href={`${paperHref}/${child.slug}`}
                      locale={locale}
                      messages={messages}
                      question={child}
                      nested
                    />
                  </li>
                ))}
              </ol>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function QuestionRow({
  locale,
  question,
  messages,
  href,
  nested = false,
}: {
  locale: Locale;
  question: QuestionListItem;
  messages: Messages;
  href: string;
  nested?: boolean;
}) {
  const label = question.title || question.questionNumber;
  const details = [
    question.kind === "mcq"
      ? messages.paper.formatMcq
      : question.kind === "essay"
        ? messages.paper.formatStructured
        : messages.paper.formatStructured,
    question.marks === null
      ? null
      : formatMessage(messages.paper.marks, { count: question.marks }),
  ].filter(Boolean);

  const content = (
    <>
      <span className="bg-surface-raised text-foreground flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold">
        {question.questionNumber}
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-foreground block truncate font-semibold">
          {label}
        </span>
        <span className="text-muted mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {details.map((detail) => (
            <span key={detail}>{detail}</span>
          ))}
          {!question.available ? (
            <span>{messages.paper.unavailableInLanguage}</span>
          ) : null}
        </span>
      </span>
      {question.available ? (
        <ArrowUpRight
          aria-hidden="true"
          className="text-muted shrink-0"
          size={17}
        />
      ) : (
        <CircleDashed
          aria-hidden="true"
          className="text-muted shrink-0"
          size={17}
        />
      )}
    </>
  );

  const rowClassName = `flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 ${
    nested ? "text-sm" : ""
  } ${
    question.available
      ? "hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      : "opacity-60"
  }`;

  return question.available ? (
    <Link
      aria-label={`${messages.paper.questionLabel.replace("{number}", question.questionNumber)}: ${label}`}
      className={rowClassName}
      href={href}
      lang={locale}
    >
      {content}
    </Link>
  ) : (
    <div aria-disabled="true" className={rowClassName}>
      {content}
    </div>
  );
}
