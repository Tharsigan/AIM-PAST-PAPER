import Link from "next/link";
import { ArrowUpRight, FileText } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatMessage } from "@/lib/i18n/format";
import type { PaperSummary } from "@/lib/question-bank/types";
import type { getMessages } from "@/lib/i18n/messages";

type Messages = ReturnType<typeof getMessages>;

type PaperCardProps = {
  locale: Locale;
  paper: PaperSummary;
  messages: Messages;
};

export function PaperCard({ locale, paper, messages }: PaperCardProps) {
  const isAvailable = paper.translatedQuestionCount > 0;
  const questionCountText = formatMessage(messages.subjects.questionCount, {
    count: paper.questionCount,
  });
  const href = `/${locale}/${paper.subjectSlug}/${paper.examYear}/paper-${paper.paperNumber}`;

  return (
    <Link
      aria-disabled={!isAvailable}
      className={`group border-border bg-surface focus-visible:outline-accent flex min-h-32 items-center gap-4 rounded-2xl border p-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
        isAvailable
          ? "hover:border-accent/40 hover:bg-surface-raised"
          : "cursor-default opacity-75"
      }`}
      href={href}
      onClick={isAvailable ? undefined : (event) => event.preventDefault()}
      tabIndex={isAvailable ? undefined : -1}
    >
      <span className="bg-accent-soft text-accent flex size-11 shrink-0 items-center justify-center rounded-xl">
        <FileText aria-hidden="true" size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-muted block text-xs font-semibold tracking-wide">
          {paper.subjectName} · {paper.examYear}
        </span>
        <span className="text-foreground mt-1 block font-semibold">
          {formatMessage(messages.subjects.paperLabel, {
            number: paper.paperNumber,
          })}
        </span>
        <span className="text-muted mt-1 block text-sm">
          {isAvailable
            ? formatMessage(messages.subjects.questionsAvailable, {
                available: paper.translatedQuestionCount,
                total: paper.questionCount,
              })
            : messages.paper.unavailableInLanguage}
        </span>
      </span>
      {isAvailable ? (
        <ArrowUpRight
          aria-hidden="true"
          className="text-muted shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          size={18}
        />
      ) : null}
      <span className="sr-only">{questionCountText}</span>
    </Link>
  );
}
