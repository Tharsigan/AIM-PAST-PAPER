import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { getHomePublicData } from "@/lib/question-bank/public-data";

export default async function PracticeHubPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ subject?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { subject } = await searchParams;

  const messages = getMessages(locale);
  const { subjects, papers } = await getHomePublicData(locale);
  const selectedSubject =
    subjects.find((s) => s.slug === subject)?.slug ?? "physics";
  const filteredPapers = papers.filter(
    (p) => p.subjectSlug === selectedSubject,
  );
  const years = Array.from(new Set(filteredPapers.map((p) => p.examYear))).sort(
    (a, b) => b - a,
  );

  return (
    <>
      <SiteHeader locale={locale} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8">
        <header className="space-y-2">
          <h1 className="text-foreground text-3xl font-semibold tracking-tight">
            {messages.home.paperPracticeTitle}
          </h1>
          <p className="text-muted text-sm">
            {messages.home.paperPracticeDescription}
          </p>
        </header>

        <div className="mt-6 flex flex-wrap gap-2">
          {subjects
            .filter((s) =>
              ["physics", "chemistry", "combined-mathematics"].includes(s.slug),
            )
            .map((s) => (
              <Link
                className={`inline-flex min-h-10 items-center rounded-xl px-4 text-sm font-semibold transition-colors ${
                  s.slug === selectedSubject
                    ? "bg-accent text-accent-foreground"
                    : "border-border bg-surface text-muted hover:text-foreground border"
                }`}
                href={`/${locale}/practice?subject=${s.slug}`}
                key={s.slug}
              >
                {s.name}
              </Link>
            ))}
        </div>

        {years.length === 0 ? (
          <div className="border-border bg-surface mt-8 rounded-2xl border p-8 text-center">
            <p className="text-foreground font-medium">
              {messages.subjects.noPapers}
            </p>
            <p className="text-muted mt-2 text-sm">
              {messages.subjects.foundationNote}
            </p>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {years.map((year) => {
              const yearPapers = filteredPapers.filter(
                (p) => p.examYear === year,
              );
              return (
                <section
                  className="border-border bg-surface rounded-2xl border p-5"
                  key={year}
                >
                  <h2 className="text-foreground text-xl font-bold tabular-nums">
                    {year}
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {yearPapers.map((paper) => (
                      <Link
                        className="border-border hover:border-accent hover:bg-accent-soft flex items-center justify-between rounded-xl border p-4 transition-colors"
                        href={`/${locale}/${selectedSubject}/${year}/paper-${paper.paperNumber}`}
                        key={paper.id}
                      >
                        <div>
                          <p className="text-foreground font-semibold">
                            {messages.subjects.paperLabel.replace(
                              "{number}",
                              String(paper.paperNumber),
                            )}
                          </p>
                          <p className="text-muted text-xs">
                            {paper.translatedQuestionCount} /{" "}
                            {paper.questionCount} {messages.coverage.questions}
                          </p>
                        </div>
                        <span className="text-accent text-sm font-semibold">
                          {messages.subjects.viewPaper} →
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
      <SiteFooter locale={locale} messages={messages} />
    </>
  );
}
