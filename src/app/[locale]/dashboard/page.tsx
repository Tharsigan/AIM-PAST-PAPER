import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  ClipboardCheck,
  Settings2,
} from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { StudentSignOut } from "@/components/student/student-sign-out";
import { formatMessage } from "@/lib/i18n/format";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { searchPublishedQuestions } from "@/lib/question-bank/search";
import { requireStudent } from "@/lib/student/auth";
import { getStudentDashboardData } from "@/lib/student/data";

export default async function StudentDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam)) notFound();
  const student = await requireStudent(localeParam);
  const data = await getStudentDashboardData(localeParam);
  if (!data) return null;

  const messages = getMessages(localeParam);
  const progress = data.progress;
  const preferredSubject = data.subjects.find(
    (subject) => subject.id === data.profile?.preferred_subject_id,
  );
  const recommendations = await searchPublishedQuestions({
    contentLocale: data.profile?.preferred_locale ?? localeParam,
    subjectSlug: preferredSubject?.slug,
    page: 1,
  });
  const displayName =
    data.profile?.display_name.trim() || data.email.split("@")[0] || data.email;
  const stats = [
    {
      label: messages.student.attempted,
      value: progress.attempts,
      icon: BookOpen,
    },
    {
      label: messages.student.correct,
      value: progress.correct,
      icon: ClipboardCheck,
    },
    {
      label: messages.student.completedExams,
      value: progress.completedExams,
      icon: ClipboardCheck,
    },
    {
      label: messages.student.bookmarks,
      value: progress.bookmarkCount,
      icon: Bookmark,
    },
  ];

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <section className="border-border bg-hero rounded-3xl border p-6 sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
                {messages.student.overview}
              </p>
              <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                {messages.student.welcome}, {displayName}
              </h1>
              <p className="text-muted mt-2 text-sm">{student.email}</p>
            </div>
            <StudentSignOut locale={localeParam} messages={messages} />
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              className="bg-accent text-accent-foreground inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
              href={`/${localeParam}/questions`}
            >
              {messages.student.browseQuestions}
              <ArrowRight aria-hidden="true" size={16} />
            </Link>
            <Link
              className="border-border bg-surface text-foreground inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              href={`/${localeParam}/dashboard/settings`}
            >
              <Settings2 aria-hidden="true" size={16} />
              {messages.student.profileSettings}
            </Link>
            <Link
              className="border-border bg-surface text-foreground inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              href={`/${localeParam}/dashboard/collections`}
            >
              {messages.student.openCollections}
            </Link>
            <Link
              className="border-border bg-surface text-foreground inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              href={`/${localeParam}/dashboard/bookmarks`}
            >
              {messages.student.bookmarks}
            </Link>
          </div>
        </section>

        <section
          aria-label={messages.student.overview}
          className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {stats.map(({ label, value, icon: Icon }) => (
            <article
              className="border-border bg-surface rounded-2xl border p-4"
              key={label}
            >
              <div className="text-muted flex items-center justify-between text-sm">
                <span>{label}</span>
                <Icon aria-hidden="true" className="text-accent" size={18} />
              </div>
              <p className="text-foreground mt-2 text-3xl font-semibold">
                {value}
              </p>
            </article>
          ))}
        </section>

        {progress.activeExams.length ? (
          <section className="mt-9">
            <h2 className="text-foreground text-xl font-semibold">
              {messages.student.examInProgress}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {progress.activeExams.map((exam) => (
                <Link
                  className="border-border bg-surface hover:bg-surface-raised flex items-center justify-between gap-3 rounded-2xl border p-4"
                  href={`/${exam.locale_code}/exam/${exam.id}`}
                  key={exam.id}
                >
                  <span>
                    <span className="text-foreground block font-semibold">
                      {exam.subject_name} · {exam.exam_year} ·{" "}
                      {formatMessage(messages.subjects.paperLabel, {
                        number: exam.paper_number,
                      })}
                    </span>
                    <span className="text-muted mt-1 block text-xs">
                      {new Date(exam.started_at).toLocaleString(localeParam)}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="text-accent"
                    size={18}
                  />
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <section aria-labelledby="recent-activity-title">
            <h2
              className="text-foreground text-xl font-semibold"
              id="recent-activity-title"
            >
              {messages.student.recentActivity}
            </h2>
            {progress.recent.length ? (
              <ul className="mt-3 space-y-2">
                {progress.recent.map((question) => (
                  <li key={question.id}>
                    <Link
                      className="border-border bg-surface hover:bg-surface-raised flex min-h-16 items-center justify-between gap-3 rounded-2xl border p-4"
                      href={`/${localeParam}/${question.subject_slug}/${question.exam_year}/paper-${question.paper_number}/${question.slug}`}
                    >
                      <span>
                        <span className="text-foreground block font-semibold">
                          {question.short_title ??
                            formatMessage(messages.paper.questionLabel, {
                              number: question.question_number,
                            })}
                        </span>
                        <span className="text-muted mt-1 block text-xs">
                          {question.subject_name} · {question.exam_year} ·{" "}
                          {formatMessage(messages.subjects.paperLabel, {
                            number: question.paper_number,
                          })}
                        </span>
                      </span>
                      <ArrowRight
                        aria-hidden="true"
                        className="text-accent"
                        size={17}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-border bg-surface text-muted mt-3 rounded-2xl border p-5 text-sm leading-6">
                {messages.student.noActivity}
              </p>
            )}
          </section>

          <section aria-labelledby="progress-title">
            <h2
              className="text-foreground text-xl font-semibold"
              id="progress-title"
            >
              {messages.student.progress}
            </h2>
            {progress.bySubject.length ? (
              <div className="mt-3 space-y-3">
                {progress.bySubject.map((item) => {
                  const marked = item.correct + item.incorrect;
                  const percent = marked
                    ? Math.round((item.correct / marked) * 100)
                    : 0;
                  return (
                    <article
                      className="border-border bg-surface rounded-2xl border p-4"
                      key={item.slug}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-foreground font-semibold">
                          {item.name}
                        </h3>
                        <span className="text-muted text-xs">
                          {item.attempts} · {percent}%
                        </span>
                      </div>
                      <div
                        aria-label={`${item.name}: ${percent}% of marked MCQ attempts correct`}
                        className="bg-surface-raised mt-3 h-2 overflow-hidden rounded-full"
                        role="img"
                      >
                        <div
                          className="bg-accent h-full rounded-full"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="border-border bg-surface text-muted mt-3 rounded-2xl border p-5 text-sm leading-6">
                {messages.student.noActivity}
              </p>
            )}
          </section>
        </div>

        <section aria-labelledby="topic-progress-title" className="mt-10">
          <h2
            className="text-foreground text-xl font-semibold"
            id="topic-progress-title"
          >
            {messages.student.topicProgress}
          </h2>
          {progress.byTopic.length ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {progress.byTopic.map((topic) => {
                const marked = topic.correct + topic.incorrect;
                const percent = marked
                  ? Math.round((topic.correct / marked) * 100)
                  : 0;
                return (
                  <Link
                    className="border-border bg-surface hover:bg-surface-raised block rounded-2xl border p-4"
                    href={`/${localeParam}/${topic.subject_slug}/units/${topic.slug}`}
                    key={topic.id}
                  >
                    <h3 className="text-foreground font-semibold">
                      {topic.title}
                    </h3>
                    <p className="text-muted mt-1 text-xs">
                      {topic.attempts} · {percent}%
                    </p>
                    <div className="bg-surface-raised mt-3 h-2 overflow-hidden rounded-full">
                      <div
                        className="bg-accent h-full rounded-full"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="border-border bg-surface text-muted mt-3 rounded-2xl border p-5 text-sm leading-6">
              {messages.student.noTopicProgress}
            </p>
          )}
        </section>

        <section aria-labelledby="recommended-practice-title" className="mt-10">
          <h2
            className="text-foreground text-xl font-semibold"
            id="recommended-practice-title"
          >
            {messages.student.recommendedPractice}
          </h2>
          <p className="text-muted mt-1 text-sm">
            {messages.student.recommendedDescription}
          </p>
          {recommendations.results.length ? (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recommendations.results.slice(0, 3).map((question) => (
                <li key={question.id}>
                  <Link
                    className="border-border bg-surface hover:bg-surface-raised block h-full rounded-2xl border p-4"
                    href={question.href}
                  >
                    <span className="text-accent text-xs font-semibold">
                      {question.subjectName} · {question.examYear}
                    </span>
                    <span className="text-foreground mt-2 block font-semibold">
                      {question.title ??
                        messages.paper.questionLabel.replace(
                          "{number}",
                          question.questionNumber,
                        )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        {progress.recentExams.length ? (
          <section aria-labelledby="exam-history-title" className="mt-10">
            <h2
              className="text-foreground text-xl font-semibold"
              id="exam-history-title"
            >
              {messages.student.completedExams}
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {progress.recentExams.map((exam) => (
                <li
                  className="border-border bg-surface rounded-2xl border p-4"
                  key={exam.id}
                >
                  <p className="text-foreground font-semibold">
                    {exam.subject_name} · {exam.exam_year} ·{" "}
                    {formatMessage(messages.subjects.paperLabel, {
                      number: exam.paper_number,
                    })}
                  </p>
                  <p className="text-muted mt-2 text-sm">
                    {messages.student.objectiveScore}:{" "}
                    {exam.objective_earned_marks ?? 0} /{" "}
                    {exam.objective_available_marks ?? 0}
                  </p>
                  {exam.manual_question_count > 0 ? (
                    <p className="text-muted mt-2 text-xs leading-5">
                      {messages.student.manualReview}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
