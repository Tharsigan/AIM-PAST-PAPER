import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PaperQuestionList } from "@/components/question-bank/paper-question-list";
import { ExamStartButton } from "@/components/student/exam-start-button";
import { EmptyState } from "@/components/ui/empty-state";
import { subjectSlugs } from "@/lib/catalog/subjects";
import { formatMessage } from "@/lib/i18n/format";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { getPublishedPaperPage } from "@/lib/question-bank/public-data";

type RouteParams = Promise<{
  locale: string;
  subject: string;
  year: string;
  paperNumber: string;
}>;

export const instant = false;

export function generateStaticParams() {
  return [{ year: "2016", paperNumber: "1" }];
}

export async function generateMetadata({
  params,
}: {
  params: RouteParams;
}): Promise<Metadata> {
  const { locale: localeParam, subject, year, paperNumber } = await params;
  const locale = isLocale(localeParam) ? localeParam : "en";
  const subjectSlug = subjectSlugs.find((slug) => slug === subject);
  if (!subjectSlug) {
    return {};
  }
  const messages = getMessages(locale);
  return {
    title: formatMessage(messages.paper.title, {
      subject: messages.subjects[subjectSlug].name,
      year,
      number: paperNumber,
    }),
    description: messages.paper.questionList,
  };
}

export default async function PaperPage({ params }: { params: RouteParams }) {
  const {
    locale: localeParam,
    subject: subjectParam,
    year,
    paperNumber,
  } = await params;
  if (!isLocale(localeParam)) {
    notFound();
  }

  const subjectSlug = subjectSlugs.find((slug) => slug === subjectParam);
  if (!subjectSlug || !/^\d{4}$/.test(year) || !/^[12]$/.test(paperNumber)) {
    notFound();
  }

  const messages = getMessages(localeParam);
  const paperPage = await getPublishedPaperPage(
    subjectSlug,
    Number(year),
    Number(paperNumber),
    localeParam,
  );
  if (!paperPage) {
    notFound();
  }

  const formatLabel =
    paperPage.paper.format === "mcq"
      ? messages.paper.formatMcq
      : paperPage.paper.format === "structured"
        ? messages.paper.formatStructured
        : messages.paper.formatMixed;
  const title = formatMessage(messages.paper.title, {
    subject: paperPage.paper.subjectName,
    year: paperPage.paper.examYear,
    number: paperPage.paper.paperNumber,
  });

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-12 sm:px-8 sm:pt-12 sm:pb-16">
        <Link
          className="text-muted hover:text-foreground focus-visible:outline-accent inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          href={`/${localeParam}/${subjectSlug}`}
        >
          <ArrowLeft aria-hidden="true" size={17} />
          {formatMessage(messages.paper.backToSubject, {
            subject: paperPage.paper.subjectName,
          })}
        </Link>

        <header className="border-border mt-7 border-b pb-7">
          <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
            {paperPage.paper.examYear} · {paperPage.paper.subjectName}
          </p>
          <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <div className="text-muted mt-4 flex flex-wrap gap-2 text-sm">
            <span className="border-border bg-surface rounded-full border px-3 py-1.5">
              {formatLabel}
            </span>
            <span className="border-border bg-surface rounded-full border px-3 py-1.5">
              {formatMessage(messages.subjects.questionsAvailable, {
                available: paperPage.paper.translatedQuestionCount,
                total: paperPage.paper.questionCount,
              })}
            </span>
          </div>
          <div className="mt-5">
            <ExamStartButton
              locale={localeParam}
              messages={messages}
              paperId={paperPage.paper.id}
            />
          </div>
        </header>

        <section aria-labelledby="paper-questions-heading" className="pt-8">
          <h2
            className="text-foreground mb-4 text-xl font-semibold tracking-tight sm:text-2xl"
            id="paper-questions-heading"
          >
            {messages.paper.questionList}
          </h2>
          {paperPage.questions.length ? (
            <PaperQuestionList
              locale={localeParam}
              messages={messages}
              paper={paperPage.paper}
              questions={paperPage.questions}
            />
          ) : (
            <EmptyState title={messages.paper.noQuestions} />
          )}
        </section>
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
