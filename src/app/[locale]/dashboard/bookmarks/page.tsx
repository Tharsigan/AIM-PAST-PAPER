import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { QuestionBookmarkButton } from "@/components/student/question-bookmark-button";
import { EmptyState } from "@/components/ui/empty-state";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { requireStudent } from "@/lib/student/auth";
import { getStudentBookmarks } from "@/lib/student/data";

export default async function StudentBookmarksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam)) notFound();
  await requireStudent(localeParam);
  const bookmarks = await getStudentBookmarks(localeParam);
  if (!bookmarks) return null;
  const messages = getMessages(localeParam);

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <h1 className="text-foreground text-3xl font-semibold tracking-tight">
          {messages.student.bookmarks}
        </h1>
        {bookmarks.length ? (
          <ul className="mt-5 space-y-3">
            {bookmarks.map((question) => (
              <li
                className="border-border bg-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4"
                key={question.id}
              >
                <Link
                  className="text-foreground hover:text-accent font-semibold"
                  href={question.href}
                >
                  {question.title}
                </Link>
                <QuestionBookmarkButton
                  bookmarked
                  locale={localeParam}
                  messages={messages}
                  questionId={question.id}
                  signedIn
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-5">
            <EmptyState
              description={messages.student.noActivity}
              title={messages.student.bookmarks}
            />
          </div>
        )}
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
