import Link from "next/link";
import { ArrowDown, ArrowRight, BookOpenText } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PaperCard } from "@/components/question-bank/paper-card";
import { EmptyState } from "@/components/ui/empty-state";
import { SubjectCard } from "@/components/ui/subject-card";
import { formatMessage } from "@/lib/i18n/format";
import { getHomePublicData } from "@/lib/question-bank/public-data";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { notFound } from "next/navigation";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  const messages = getMessages(locale);
  const { subjects, papers, units } = await getHomePublicData(locale);

  return (
    <>
      <SiteHeader locale={locale} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-16 sm:px-8 sm:pt-12 sm:pb-20">
        <section
          aria-labelledby="home-title"
          className="border-border bg-hero relative overflow-hidden rounded-[2rem] border px-6 py-11 sm:px-12 sm:py-16 lg:px-16"
        >
          <div
            aria-hidden="true"
            className="border-accent/15 pointer-events-none absolute -top-32 -right-20 size-80 rounded-full border sm:size-[26rem]"
          />
          <div
            aria-hidden="true"
            className="border-accent/15 pointer-events-none absolute -top-16 -right-4 size-56 rounded-full border sm:size-[19rem]"
          />
          <div className="relative max-w-2xl">
            <p className="border-accent/20 bg-accent-soft text-accent inline-flex rounded-full border px-3 py-1.5 text-xs font-bold tracking-wide sm:text-sm">
              {messages.home.eyebrow}
            </p>
            <h1
              className="text-foreground mt-6 max-w-xl text-4xl leading-[1.08] font-semibold tracking-[-0.04em] sm:text-5xl lg:text-6xl"
              id="home-title"
            >
              {messages.home.title}
            </h1>
            <p className="text-muted mt-5 max-w-xl text-base leading-7 sm:text-lg sm:leading-8">
              {messages.home.description}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                className="bg-accent text-accent-foreground hover:bg-accent-hover focus-visible:outline-accent inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                href="#subjects"
              >
                {messages.home.chooseSubject}
                <ArrowDown aria-hidden="true" size={16} />
              </Link>
              <Link
                className="border-border bg-surface text-foreground hover:bg-surface-raised focus-visible:outline-accent inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                href="#past-papers"
              >
                {messages.home.paperPracticeTitle}
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="subjects-heading"
          className="scroll-mt-8 pt-12 sm:pt-16"
          id="subjects"
        >
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <h2
              className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl"
              id="subjects-heading"
            >
              {messages.home.chooseSubject}
            </h2>
            <p className="text-muted text-sm">
              {messages.home.availableLanguages}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
            {subjects.map((subject) => (
              <SubjectCard
                key={subject.slug}
                locale={locale}
                subject={subject}
              />
            ))}
          </div>
        </section>

        <section
          aria-labelledby="past-papers-heading"
          className="scroll-mt-8 pt-14 sm:pt-20"
          id="past-papers"
        >
          <div className="mb-5 max-w-2xl">
            <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
              {messages.home.paperPracticeTitle}
            </p>
            <h2
              className="text-foreground mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
              id="past-papers-heading"
            >
              {messages.home.recentPapers}
            </h2>
            <p className="text-muted mt-2 text-sm leading-6 sm:text-base">
              {messages.home.paperPracticeDescription}
            </p>
          </div>
          {papers.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {papers.map((paper) => (
                <PaperCard
                  key={paper.id}
                  locale={locale}
                  messages={messages}
                  paper={paper}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              description={messages.subjects.yearRange}
              title={messages.subjects.noPapers}
            />
          )}
        </section>

        <section
          aria-labelledby="syllabus-heading"
          className="scroll-mt-8 pt-14 sm:pt-20"
          id="syllabus"
        >
          <div className="mb-5 max-w-2xl">
            <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
              {messages.header.syllabus}
            </p>
            <h2
              className="text-foreground mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
              id="syllabus-heading"
            >
              {messages.home.syllabusTitle}
            </h2>
            <p className="text-muted mt-2 text-sm leading-6 sm:text-base">
              {messages.home.syllabusDescription}
            </p>
          </div>
          {units.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {units.map((unit) => (
                <Link
                  className="group border-border bg-surface hover:border-accent/40 hover:bg-surface-raised focus-visible:outline-accent flex min-h-24 items-center gap-3 rounded-2xl border p-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                  href={`/${locale}/${unit.subjectSlug}/units/${unit.slug}`}
                  key={unit.id}
                >
                  <span className="bg-accent-soft text-accent flex size-10 shrink-0 items-center justify-center rounded-xl">
                    <BookOpenText aria-hidden="true" size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-muted block text-xs font-semibold">
                      {messages.subjects[unit.subjectSlug].name}
                    </span>
                    <span className="text-foreground mt-1 block font-semibold">
                      {unit.title}
                    </span>
                    <span className="text-muted mt-1 block text-xs">
                      {formatMessage(messages.subjects.questionCount, {
                        count: unit.questionCount,
                      })}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="text-muted shrink-0 transition-transform group-hover:translate-x-0.5"
                    size={17}
                  />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title={messages.subjects.noUnits} />
          )}
        </section>
      </main>
      <SiteFooter locale={locale} messages={messages} />
    </>
  );
}
