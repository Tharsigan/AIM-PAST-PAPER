import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { notFound } from "next/navigation";
import { QuestionAnswerForm } from "@/components/question-bank/question-answer-form";
import { RichContent } from "@/components/question-bank/rich-content";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { EmptyState } from "@/components/ui/empty-state";
import { CollectionPicker } from "@/components/student/collection-picker";
import { QuestionBookmarkButton } from "@/components/student/question-bookmark-button";
import { subjectSlugs } from "@/lib/catalog/subjects";
import { formatMessage } from "@/lib/i18n/format";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { getPublicQuestionPage } from "@/lib/question-bank/public-data";
import { getCurrentStudent } from "@/lib/student/auth";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

type RouteParams = Promise<{
  locale: string;
  subject: string;
  year: string;
  paperNumber: string;
  questionSlug: string;
}>;

export const instant = false;

export function generateStaticParams() {
  return [{ year: "2016", paperNumber: "1", questionSlug: "build-validation" }];
}

export async function generateMetadata({
  params,
}: {
  params: RouteParams;
}): Promise<Metadata> {
  const {
    locale: localeParam,
    subject,
    year,
    paperNumber,
    questionSlug,
  } = await params;
  const locale = isLocale(localeParam) ? localeParam : "en";
  const subjectSlug = subjectSlugs.find((slug) => slug === subject);
  if (!subjectSlug) {
    return {};
  }
  const messages = getMessages(locale);
  return {
    title: formatMessage(messages.question.title, {
      subject: messages.subjects[subjectSlug].name,
      year,
      paper: paperNumber,
      question: questionSlug,
    }),
    description: messages.question.practiceDescription,
  };
}

export default async function QuestionPage({
  params,
}: {
  params: RouteParams;
}) {
  const {
    locale: localeParam,
    subject: subjectParam,
    year,
    paperNumber,
    questionSlug,
  } = await params;
  if (!isLocale(localeParam)) {
    notFound();
  }

  const subjectSlug = subjectSlugs.find((slug) => slug === subjectParam);
  if (
    !subjectSlug ||
    !/^\d{4}$/.test(year) ||
    !/^[12]$/.test(paperNumber) ||
    !questionSlug
  ) {
    notFound();
  }

  const messages = getMessages(localeParam);
  const page = await getPublicQuestionPage(
    subjectSlug,
    Number(year),
    Number(paperNumber),
    questionSlug,
    localeParam,
  );
  if (!page) {
    notFound();
  }
  const student = await getCurrentStudent();
  let bookmarked = false;
  if (student) {
    const supabase = await createSupabaseAuthServerClient();
    const { data: bookmark, error } = await supabase
      .from("student_question_bookmarks")
      .select("question_id")
      .eq("user_id", student.userId)
      .eq("question_id", page.question.id)
      .maybeSingle();
    if (error) {
      throw new Error("Could not load question bookmark status.", {
        cause: error,
      });
    }
    bookmarked = Boolean(bookmark);
  }

  const questionTitle =
    page.question.title ??
    formatMessage(messages.paper.questionLabel, {
      number: page.question.questionNumber,
    });
  const paperHref = `/${localeParam}/${subjectSlug}/${page.paper.examYear}/paper-${page.paper.paperNumber}`;

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-12 sm:px-8 sm:pt-12 sm:pb-16">
        <Link
          className="text-muted hover:text-foreground focus-visible:outline-accent inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          href={paperHref}
        >
          <ArrowLeft aria-hidden="true" size={17} />
          {messages.question.backToPaper}
        </Link>

        <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <article className="min-w-0">
            <header className="border-border border-b pb-6">
              <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
                {page.paper.subjectName} · {page.paper.examYear} ·{" "}
                {formatMessage(messages.subjects.paperLabel, {
                  number: page.paper.paperNumber,
                })}
              </p>
              <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                {questionTitle}
              </h1>
              {page.question.marks !== null ? (
                <p className="text-muted mt-3 text-sm">
                  {formatMessage(messages.question.marks, {
                    marks: page.question.marks,
                  })}
                </p>
              ) : null}
            </header>

            {page.parentQuestion ? (
              <aside className="border-border bg-surface my-5 rounded-2xl border p-4">
                <p className="text-muted text-xs font-bold tracking-[0.12em] uppercase">
                  {messages.question.parentQuestion}
                </p>
                <Link
                  className="text-foreground hover:text-accent mt-2 inline-flex items-center gap-2 font-semibold"
                  href={`${paperHref}/${page.parentQuestion.slug}`}
                >
                  {formatMessage(messages.paper.questionLabel, {
                    number: page.parentQuestion.questionNumber,
                  })}
                  <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </aside>
            ) : null}

            {page.question.available ? (
              <div className="space-y-5 py-6">
                {page.contentBlocks.length ? (
                  <RichContent blocks={page.contentBlocks} />
                ) : (
                  <EmptyState title={messages.question.noContent} />
                )}
                {page.question.kind === "mcq" ||
                page.question.kind === "structured" ||
                page.question.kind === "essay" ? (
                  <QuestionAnswerForm
                    kind={page.question.kind}
                    locale={localeParam}
                    messages={messages}
                    options={page.options}
                    questionId={page.question.id}
                  />
                ) : null}
              </div>
            ) : (
              <div className="py-6">
                <EmptyState title={messages.question.noTranslation} />
              </div>
            )}

            {page.subquestions.length ? (
              <section
                aria-labelledby="subquestions-heading"
                className="border-border border-t py-6"
              >
                <h2
                  className="text-foreground text-lg font-semibold"
                  id="subquestions-heading"
                >
                  {messages.question.subquestions}
                </h2>
                <ul className="mt-3 space-y-2">
                  {page.subquestions.map((subquestion) => (
                    <li key={subquestion.id}>
                      <Link
                        className="border-border bg-surface text-foreground hover:bg-surface-raised flex min-h-12 items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition-colors"
                        href={`${paperHref}/${subquestion.slug}`}
                      >
                        {formatMessage(messages.paper.questionLabel, {
                          number: subquestion.questionNumber,
                        })}
                        <ArrowRight
                          aria-hidden="true"
                          className="text-muted"
                          size={17}
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {page.previousQuestion || page.nextQuestion ? (
              <nav
                aria-label={messages.question.questionNavigation}
                className="border-border flex items-center justify-between gap-3 border-t py-5"
              >
                {page.previousQuestion ? (
                  <Link
                    className="border-border bg-surface text-foreground hover:bg-surface-raised inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
                    href={`${paperHref}/${page.previousQuestion.slug}`}
                  >
                    <ChevronLeft aria-hidden="true" size={18} />
                    {formatMessage(messages.question.previous, {
                      number: page.previousQuestion.questionNumber,
                    })}
                  </Link>
                ) : (
                  <span />
                )}
                {page.nextQuestion ? (
                  <Link
                    className="border-border bg-surface text-foreground hover:bg-surface-raised inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
                    href={`${paperHref}/${page.nextQuestion.slug}`}
                  >
                    {formatMessage(messages.question.next, {
                      number: page.nextQuestion.questionNumber,
                    })}
                    <ChevronRight aria-hidden="true" size={18} />
                  </Link>
                ) : null}
              </nav>
            ) : null}
          </article>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <section className="border-border bg-surface space-y-4 rounded-2xl border p-4">
              <QuestionBookmarkButton
                bookmarked={bookmarked}
                locale={localeParam}
                messages={messages}
                questionId={page.question.id}
                signedIn={Boolean(student)}
              />
              {student ? (
                <CollectionPicker
                  locale={localeParam}
                  messages={messages}
                  questionId={page.question.id}
                />
              ) : null}
            </section>
            {page.units.length ? (
              <section className="border-border bg-surface rounded-2xl border p-4">
                <h2 className="text-foreground flex items-center gap-2 text-sm font-semibold">
                  <BookOpen
                    aria-hidden="true"
                    className="text-accent"
                    size={17}
                  />
                  {messages.question.relatedUnits}
                </h2>
                <ul className="mt-3 space-y-2">
                  {page.units.map((unit) => (
                    <li key={unit.slug}>
                      <Link
                        className="text-muted hover:bg-surface-raised hover:text-foreground block rounded-lg px-2 py-2 text-sm"
                        href={`/${localeParam}/${subjectSlug}/units/${unit.slug}`}
                      >
                        {unit.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {page.relatedQuestions.length ? (
              <section className="border-border bg-surface rounded-2xl border p-4">
                <h2 className="text-foreground text-sm font-semibold">
                  {messages.question.relatedQuestions}
                </h2>
                <ul className="mt-3 space-y-2">
                  {page.relatedQuestions.map((related) => (
                    <li key={related.id}>
                      <Link
                        className="text-muted hover:bg-surface-raised hover:text-foreground flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm"
                        href={`/${localeParam}/${related.subjectSlug}/${related.examYear}/paper-${related.paperNumber}/${related.slug}`}
                      >
                        <span>
                          {related.examYear} ·{" "}
                          {formatMessage(messages.paper.questionLabel, {
                            number: related.questionNumber,
                          })}
                        </span>
                        <ArrowRight aria-hidden="true" size={15} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </aside>
        </div>
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
