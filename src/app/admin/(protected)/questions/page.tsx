import Link from "next/link";
import { getAdminQuestionList } from "@/lib/admin/data";

export default async function AdminQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: rawPage } = await searchParams;
  const requestedPage = Number(rawPage ?? 1);
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
  const result = await getAdminQuestionList(page);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Question management
          </h1>
          <p className="text-muted mt-2 text-sm">
            {result.totalCount} question records across all workflow states.
          </p>
        </div>
        <Link
          className="bg-accent inline-flex min-h-10 items-center rounded-xl px-4 text-sm font-semibold text-white"
          href="/admin/questions/new"
        >
          Create question
        </Link>
      </header>
      {result.questions.length ? (
        <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[50rem] text-left text-sm">
            <thead className="bg-surface-raised text-muted text-xs tracking-wide uppercase">
              <tr>
                <th className="px-4 py-3">Question</th>
                <th className="px-4 py-3">Paper</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Workflow</th>
                <th className="px-4 py-3">Languages</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {result.questions.map((question) => (
                <tr key={question.id}>
                  <td className="px-4 py-4 font-medium">
                    {question.question_number}{" "}
                    <span className="text-muted text-xs">
                      ({question.slug})
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    {question.paper?.subject?.translations.en ?? "Subject"} ·{" "}
                    {question.paper?.exam_year} · P
                    {question.paper?.paper_number}
                  </td>
                  <td className="px-4 py-4 capitalize">{question.kind}</td>
                  <td className="px-4 py-4 capitalize">
                    {question.workflow_status}
                  </td>
                  <td className="px-4 py-4">
                    {question.locales
                      .map((locale) => (locale === "en" ? "EN" : "TA"))
                      .join(", ") || "Missing"}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <Link
                      className="text-accent font-semibold hover:underline"
                      href={`/admin/questions/${question.id}`}
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="border-border bg-surface text-muted rounded-2xl border border-dashed p-8 text-sm">
          No questions are recorded on this page.
        </p>
      )}
      {result.totalPages > 1 && (
        <nav aria-label="Question list pages" className="flex justify-between">
          {page > 1 ? (
            <Link
              className="text-accent font-semibold"
              href={`/admin/questions?page=${page - 1}`}
            >
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted text-sm">
            Page {page} of {result.totalPages}
          </span>
          {page < result.totalPages ? (
            <Link
              className="text-accent font-semibold"
              href={`/admin/questions?page=${page + 1}`}
            >
              Next →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
