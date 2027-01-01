import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { EmptyState } from "@/components/ui/empty-state";
import { subjectSlugs } from "@/lib/catalog/subjects";
import { formatMessage } from "@/lib/i18n/format";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { getPublicUnitPage } from "@/lib/question-bank/public-data";

type RouteParams = Promise<{
  locale: string;
  subject: string;
  unitSlug: string;
}>;

export const instant = false;

export function generateStaticParams() {
  return [{ unitSlug: "build-validation" }];
}

export async function generateMetadata({
  params,
}: {
  params: RouteParams;
}): Promise<Metadata> {
  const { locale: localeParam, subject, unitSlug } = await params;
  const locale = isLocale(localeParam) ? localeParam : "en";
  const subjectSlug = subjectSlugs.find((slug) => slug === subject);
  if (!subjectSlug) {
    return {};
  }
  const messages = getMessages(locale);
  return {
    title: formatMessage(messages.syllabus.unitTitle, {
      unit: unitSlug,
      subject: messages.subjects[subjectSlug].name,
    }),
    description: messages.syllabus.title,
  };
}

export default async function SyllabusUnitPage({
  params,
}: {
  params: RouteParams;
}) {
  const { locale: localeParam, subject: subjectParam, unitSlug } = await params;
  if (!isLocale(localeParam)) {
    notFound();
  }
  const subjectSlug = subjectSlugs.find((slug) => slug === subjectParam);
  if (!subjectSlug) {
    notFound();
  }

  const messages = getMessages(localeParam);
  const page = await getPublicUnitPage(subjectSlug, unitSlug, localeParam);
  if (!page) {
    notFound();
  }

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-12 sm:px-8 sm:pt-12 sm:pb-16">
        <Link
          className="text-muted hover:text-foreground focus-visible:outline-accent inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          href={`/${localeParam}/${subjectSlug}#syllabus-units`}
        >
          <ArrowLeft aria-hidden="true" size={17} />
          {messages.syllabus.backToUnits}
        </Link>

        <header className="border-border mt-7 border-b pb-7">
          <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
            {page.subject.name} · {messages.syllabus.title}
          </p>
          <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {page.unit.title}
          </h1>
          {page.unit.description ? (
            <p className="text-muted mt-3 max-w-3xl text-base leading-7">
              {page.unit.description}
            </p>
          ) : null}
          {page.unit.code ? (
            <p className="text-muted mt-3 text-sm">{page.unit.code}</p>
          ) : null}
        </header>

        <section aria-labelledby="unit-questions-heading" className="pt-8">
          <h2
            className="text-foreground mb-4 text-xl font-semibold tracking-tight sm:text-2xl"
            id="unit-questions-heading"
          >
            {messages.syllabus.relatedQuestions}
          </h2>
          {page.questions.length ? (
            <ul className="divide-border border-border bg-surface divide-y rounded-2xl border">
              {page.questions.map((question) => (
                <li key={question.id}>
                  <Link
                    className="hover:bg-surface-raised flex min-h-16 items-center gap-3 px-4 py-3 transition-colors sm:px-5"
                    href={`/${localeParam}/${subjectSlug}/${question.examYear}/paper-${question.paperNumber}/${question.slug}`}
                  >
                    <span className="bg-surface-raised text-foreground flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold">
                      {question.questionNumber}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-foreground block font-semibold">
                        {question.title ||
                          formatMessage(messages.paper.questionLabel, {
                            number: question.questionNumber,
                          })}
                      </span>
                      <span className="text-muted mt-1 block text-xs">
                        {question.examYear} ·{" "}
                        {formatMessage(messages.subjects.paperLabel, {
                          number: question.paperNumber,
                        })}
                      </span>
                    </span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="text-muted shrink-0"
                      size={17}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={messages.syllabus.noQuestions} />
          )}
        </section>
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
