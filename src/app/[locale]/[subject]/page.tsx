import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PaperDirectory } from "@/components/question-bank/paper-directory";
import { UnitBrowser } from "@/components/question-bank/unit-browser";
import { EmptyState } from "@/components/ui/empty-state";
import { subjectSlugs } from "@/lib/catalog/subjects";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { getSubjectPublicData } from "@/lib/question-bank/public-data";

type RouteParams = Promise<{ locale: string; subject: string }>;

export function generateStaticParams() {
  return subjectSlugs.map((subject) => ({ subject }));
}

export async function generateMetadata({
  params,
}: {
  params: RouteParams;
}): Promise<Metadata> {
  const { locale: localeParam, subject: subjectParam } = await params;
  const locale = isLocale(localeParam) ? localeParam : "en";
  const subject = subjectSlugs.find((slug) => slug === subjectParam);
  if (!subject) {
    return {};
  }
  const messages = getMessages(locale);
  return {
    title: messages.subjects[subject].heading,
    description: messages.subjects[subject].description,
  };
}

export default async function SubjectPage({ params }: { params: RouteParams }) {
  const { locale: localeParam, subject: subjectParam } = await params;
  if (!isLocale(localeParam)) {
    notFound();
  }

  const subjectSlug = subjectSlugs.find((slug) => slug === subjectParam);
  if (!subjectSlug) {
    notFound();
  }

  const messages = getMessages(localeParam);
  const data = await getSubjectPublicData(subjectSlug, localeParam);
  if (!data) {
    notFound();
  }

  const publishedQuestionCount = data.papers.reduce(
    (total, paper) => total + paper.translatedQuestionCount,
    0,
  );
  const hasStatistics = data.papers.length > 0 || data.units.length > 0;

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-12 sm:px-8 sm:pt-12 sm:pb-16">
        <Link
          className="text-muted hover:text-foreground focus-visible:outline-accent inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          href={`/${localeParam}`}
        >
          <ArrowLeft aria-hidden="true" size={17} />
          {messages.subjects.backToSubjects}
        </Link>

        <section className="border-border bg-hero mt-7 rounded-[2rem] border px-6 py-9 sm:px-10 sm:py-12">
          <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
            {messages.home.eyebrow}
          </p>
          <h1 className="text-foreground mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {messages.subjects[subjectSlug].heading}
          </h1>
          <p className="text-muted mt-3 max-w-2xl text-base leading-7">
            {data.subject.description}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              className="bg-accent text-accent-foreground hover:bg-accent-hover focus-visible:outline-accent inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              href="#available-papers"
            >
              {messages.subjects.paperSelection}
              <ArrowDown aria-hidden="true" size={16} />
            </Link>
            <Link
              className="border-border bg-surface text-foreground hover:bg-surface-raised focus-visible:outline-accent inline-flex min-h-10 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              href="#syllabus-units"
            >
              {messages.subjects.syllabusUnits}
              <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          </div>
        </section>

        {hasStatistics ? (
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              [messages.subjects.publishedPapers, data.papers.length],
              [messages.subjects.publishedQuestions, publishedQuestionCount],
              [messages.subjects.publishedUnits, data.units.length],
            ].map(([label, value]) => (
              <div
                className="border-border bg-surface rounded-2xl border p-4"
                key={label}
              >
                <dt className="text-muted text-sm">{label}</dt>
                <dd className="text-foreground mt-1 text-2xl font-semibold">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        <section
          aria-labelledby="years-heading"
          className="scroll-mt-8 pt-12 sm:pt-16"
          id="available-papers"
        >
          <div className="mb-5">
            <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
              {messages.subjects.yearRange}
            </p>
            <h2
              className="text-foreground mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
              id="years-heading"
            >
              {messages.subjects.availableYears}
            </h2>
          </div>
          {data.papers.length ? (
            <PaperDirectory
              locale={localeParam}
              messages={messages}
              papers={data.papers}
            />
          ) : (
            <EmptyState
              description={messages.subjects.noPublishedStats}
              title={messages.subjects.noPapers}
            />
          )}
        </section>

        <section
          aria-labelledby="units-heading"
          className="scroll-mt-8 pt-12 sm:pt-16"
          id="syllabus-units"
        >
          <div className="mb-5">
            <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
              {messages.syllabus.title}
            </p>
            <h2
              className="text-foreground mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
              id="units-heading"
            >
              {messages.subjects.syllabusUnits}
            </h2>
          </div>
          {data.units.length ? (
            <UnitBrowser
              locale={localeParam}
              messages={messages}
              subjectSlug={subjectSlug}
              units={data.units}
            />
          ) : (
            <EmptyState
              description={messages.subjects.noPublishedStats}
              title={messages.subjects.noUnits}
            />
          )}
        </section>
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
