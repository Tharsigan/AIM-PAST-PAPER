import Link from "next/link";
import { WorkflowActions } from "@/components/admin/workflow-actions";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminQuestionList } from "@/lib/admin/data";

export default async function AdminReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ page: rawPage }, admin] = await Promise.all([
    searchParams,
    requireAdmin(),
  ]);
  const requestedPage = Number(rawPage ?? 1);
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
  const result = await getAdminQuestionList(page, "review");
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">
          Question review
        </h1>
        <p className="text-muted mt-2 text-sm">
          {result.totalCount} questions currently awaiting review.
        </p>
      </header>
      {result.questions.length ? (
        <ul className="space-y-3">
          {result.questions.map((question) => (
            <li
              className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between"
              key={question.id}
            >
              <div>
                <Link
                  className="text-accent font-semibold hover:underline"
                  href={`/admin/questions/${question.id}`}
                >
                  Question {question.question_number} ·{" "}
                  {question.paper?.subject?.translations.en ?? "Subject"} ·{" "}
                  {question.paper?.exam_year} Paper{" "}
                  {question.paper?.paper_number}
                </Link>
                <p className="text-muted mt-1 text-xs capitalize">
                  {question.kind} ·{" "}
                  {question.locales
                    .map((locale) => locale.toUpperCase())
                    .join(", ") || "No translated statement"}
                </p>
              </div>
              <WorkflowActions
                questionId={question.id}
                role={admin.role}
                status={question.workflow_status}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-border bg-surface text-muted rounded-2xl border border-dashed p-8 text-sm">
          There are no questions waiting for review.
        </p>
      )}
      {result.totalPages > 1 && (
        <nav aria-label="Review queue pages" className="flex justify-between">
          {page > 1 ? (
            <Link
              className="text-accent font-semibold"
              href={`/admin/review?page=${page - 1}`}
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
              href={`/admin/review?page=${page + 1}`}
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
