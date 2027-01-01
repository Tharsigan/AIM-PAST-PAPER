import Link from "next/link";
import { Search } from "lucide-react";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getSubjects, subjectSlugs } from "@/lib/catalog/subjects";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import {
  getSearchUnits,
  searchPublishedQuestions,
} from "@/lib/question-bank/search";

type RawSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function validEnum<T extends string>(
  value: string | undefined,
  values: readonly T[],
) {
  return value ? values.find((candidate) => candidate === value) : undefined;
}

export default async function QuestionSearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam)) notFound();
  const messages = getMessages(localeParam);
  const raw = await searchParams;
  const query = first(raw.q)?.trim().slice(0, 120) ?? "";
  const subject = validEnum(first(raw.subject), subjectSlugs);
  const yearValue = Number(first(raw.year));
  const year =
    Number.isInteger(yearValue) && yearValue >= 2016 && yearValue <= 2026
      ? yearValue
      : undefined;
  const contentLocale =
    validEnum(first(raw.language), ["en", "ta"] as const) ?? localeParam;
  const kind = validEnum(first(raw.kind), [
    "mcq",
    "structured",
    "essay",
  ] as const);
  const difficulty = validEnum(first(raw.difficulty), [
    "easy",
    "medium",
    "hard",
  ] as const);
  const rawPage = Number(first(raw.page));
  const page =
    Number.isInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 251) : 1;
  const [subjects, units] = await Promise.all([
    getSubjects(localeParam),
    getSearchUnits(contentLocale),
  ]);
  const selectedUnit = units.find(
    (unit) =>
      unit.id === first(raw.unit) && (!subject || unit.subjectSlug === subject),
  );
  const result = await searchPublishedQuestions({
    query,
    subjectSlug: subject,
    examYear: year,
    unitId: selectedUnit?.id,
    kind,
    difficulty,
    contentLocale,
    page,
  });
  const pageCount = Math.max(1, Math.min(251, Math.ceil(result.total / 20)));

  function pageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (subject) params.set("subject", subject);
    if (year) params.set("year", String(year));
    if (selectedUnit) params.set("unit", selectedUnit.id);
    if (kind) params.set("kind", kind);
    if (difficulty) params.set("difficulty", difficulty);
    params.set("language", contentLocale);
    params.set("page", String(targetPage));
    return `/${localeParam}/questions?${params.toString()}`;
  }

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <header className="max-w-3xl">
          <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
            {messages.home.eyebrow}
          </p>
          <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {messages.student.searchTitle}
          </h1>
          <p className="text-muted mt-3 text-sm leading-6">
            {messages.home.paperPracticeDescription}
          </p>
        </header>

        <form
          action={`/${localeParam}/questions`}
          className="border-border bg-surface mt-7 grid gap-3 rounded-3xl border p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4"
        >
          <label className="space-y-1.5 text-sm font-semibold sm:col-span-2 lg:col-span-4">
            {messages.student.searchTitle}
            <input
              className="border-border bg-background text-foreground focus-visible:outline-accent min-h-11 w-full rounded-xl border px-3 outline-offset-2 focus-visible:outline-2"
              defaultValue={query}
              maxLength={120}
              name="q"
              placeholder={messages.student.searchPlaceholder}
              type="search"
            />
          </label>
          <label className="space-y-1.5 text-sm font-semibold">
            {messages.header.subjects}
            <select
              className="border-border bg-background text-foreground min-h-11 w-full rounded-xl border px-3"
              defaultValue={subject ?? ""}
              name="subject"
            >
              <option value="">{messages.student.allSubjects}</option>
              {subjects.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-semibold">
            {messages.subjects.availableYears}
            <select
              className="border-border bg-background text-foreground min-h-11 w-full rounded-xl border px-3"
              defaultValue={year ?? ""}
              name="year"
            >
              <option value="">{messages.student.allYears}</option>
              {Array.from({ length: 11 }, (_, index) => 2026 - index).map(
                (item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-semibold">
            {messages.student.topicProgress}
            <select
              className="border-border bg-background text-foreground min-h-11 w-full rounded-xl border px-3"
              defaultValue={selectedUnit?.id ?? ""}
              name="unit"
            >
              <option value="">{messages.student.allTopics}</option>
              {units
                .filter((unit) => !subject || unit.subjectSlug === subject)
                .map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.title}
                  </option>
                ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-semibold">
            {messages.student.questionType}
            <select
              className="border-border bg-background text-foreground min-h-11 w-full rounded-xl border px-3"
              defaultValue={kind ?? ""}
              name="kind"
            >
              <option value="">{messages.student.allTypes}</option>
              <option value="mcq">{messages.student.mcq}</option>
              <option value="structured">{messages.student.structured}</option>
              <option value="essay">{messages.student.essay}</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-semibold">
            {messages.student.difficulty}
            <select
              className="border-border bg-background text-foreground min-h-11 w-full rounded-xl border px-3"
              defaultValue={difficulty ?? ""}
              name="difficulty"
            >
              <option value="">{messages.student.allDifficulties}</option>
              <option value="easy">{messages.student.easy}</option>
              <option value="medium">{messages.student.medium}</option>
              <option value="hard">{messages.student.hard}</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-semibold">
            {messages.header.changeLanguage}
            <select
              className="border-border bg-background text-foreground min-h-11 w-full rounded-xl border px-3"
              defaultValue={contentLocale}
              name="language"
            >
              <option value="en">{messages.header.english}</option>
              <option value="ta">{messages.header.tamil}</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              className="bg-accent text-accent-foreground inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
              type="submit"
            >
              <Search aria-hidden="true" size={17} />
              {messages.student.searchAction}
            </button>
          </div>
        </form>

        <section aria-labelledby="search-results-title" className="mt-9">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <h2
              className="text-foreground text-xl font-semibold"
              id="search-results-title"
            >
              {messages.student.searchResults}
            </h2>
            <p className="text-muted text-sm">{result.total}</p>
          </div>
          {result.results.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {result.results.map((question) => (
                <li key={question.id}>
                  <Link
                    className="border-border bg-surface hover:bg-surface-raised focus-visible:outline-accent block h-full rounded-2xl border p-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                    href={question.href}
                  >
                    <p className="text-accent text-xs font-bold">
                      {question.subjectName} · {question.examYear} ·{" "}
                      {messages.subjects.paperLabel.replace(
                        "{number}",
                        String(question.paperNumber),
                      )}
                    </p>
                    <h3 className="text-foreground mt-2 font-semibold">
                      {question.title ??
                        messages.paper.questionLabel.replace(
                          "{number}",
                          question.questionNumber,
                        )}
                    </h3>
                    {question.preview ? (
                      <p className="text-muted mt-2 line-clamp-3 text-sm leading-6">
                        {question.preview}
                      </p>
                    ) : null}
                    <div className="text-muted mt-4 flex flex-wrap gap-2 text-xs">
                      <span>{messages.student[question.kind]}</span>
                      {question.marks !== null ? (
                        <span>
                          {messages.paper.marks.replace(
                            "{count}",
                            String(question.marks),
                          )}
                        </span>
                      ) : null}
                      {question.difficulty ? (
                        <span>{messages.student[question.difficulty]}</span>
                      ) : null}
                      {question.units.map((unit) => (
                        <span
                          className="border-border rounded-full border px-2 py-1"
                          key={unit.id}
                        >
                          {unit.title}
                        </span>
                      ))}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border-border bg-surface text-muted rounded-2xl border p-6 text-sm leading-6">
              {messages.student.noResults}
            </p>
          )}
          {pageCount > 1 ? (
            <nav
              aria-label={messages.student.searchResults}
              className="mt-6 flex items-center justify-between gap-4"
            >
              {page > 1 ? (
                <Link
                  className="border-border rounded-xl border px-4 py-2 text-sm font-semibold"
                  href={pageHref(page - 1)}
                >
                  {messages.student.previousPage}
                </Link>
              ) : (
                <span />
              )}
              <span className="text-muted text-sm">
                {messages.student.pageOf
                  .replace("{page}", String(page))
                  .replace("{pages}", String(pageCount))}
              </span>
              {page < pageCount ? (
                <Link
                  className="border-border rounded-xl border px-4 py-2 text-sm font-semibold"
                  href={pageHref(page + 1)}
                >
                  {messages.student.nextPage}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </section>
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
