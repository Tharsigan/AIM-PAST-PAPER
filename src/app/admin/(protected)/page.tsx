import Link from "next/link";
import { getAdminDashboardData } from "@/lib/admin/data";

const cards = [
  { key: "totalSubjects", label: "Active subjects" },
  { key: "totalPapers", label: "Papers recorded" },
  { key: "totalQuestions", label: "Questions recorded" },
  { key: "publishedQuestions", label: "Published questions" },
  { key: "draftQuestions", label: "Draft questions" },
  { key: "pendingReviews", label: "Pending reviews" },
] as const;

export default async function AdminOverviewPage() {
  const data = await getAdminDashboardData();
  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-accent text-sm font-semibold tracking-wide uppercase">
            Content operations
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Administrator overview
          </h1>
          <p className="text-muted mt-2 max-w-2xl text-sm leading-6">
            Live counts and content coverage from the configured question-bank
            database.
          </p>
        </div>
        <Link
          className="border-border bg-surface hover:bg-surface-raised inline-flex min-h-10 items-center rounded-xl border px-4 text-sm font-semibold"
          href="/admin/coverage"
        >
          View coverage matrix
        </Link>
      </header>

      <section
        aria-label="Content statistics"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
      >
        {cards.map(({ key, label }) => (
          <article
            className="border-border bg-surface rounded-2xl border p-5"
            key={key}
          >
            <p className="text-muted text-sm font-medium">{label}</p>
            <p className="mt-3 text-3xl font-semibold tabular-nums">
              {data[key]}
            </p>
          </article>
        ))}
      </section>

      <section className="border-border bg-surface rounded-2xl border p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Coverage snapshot</h2>
            <p className="text-muted mt-1 text-sm">
              Published, translated question coverage across 2016–2026.
            </p>
          </div>
          <p className="text-2xl font-semibold tabular-nums">
            {data.coverage.averagePercent}%
          </p>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {(["physics", "chemistry"] as const).map((subjectSlug) => {
            const cells = data.coverage.cells.filter(
              (cell) => cell.subjectSlug === subjectSlug,
            );
            const completed = cells.filter(
              (cell) => cell.completionPercent === 100,
            ).length;
            const subjectName =
              subjectSlug === "physics" ? "Physics" : "Chemistry";
            return (
              <div
                className="border-border bg-background rounded-xl border p-4"
                key={subjectSlug}
              >
                <div className="flex justify-between gap-3">
                  <h3 className="font-semibold">{subjectName}</h3>
                  <span className="text-muted text-sm">
                    {completed}/{cells.length} cells complete
                  </span>
                </div>
                <div
                  aria-label={`${subjectName} coverage`}
                  className="bg-surface-raised mt-3 h-2 overflow-hidden rounded-full"
                >
                  <div
                    className="bg-accent h-full rounded-full"
                    style={{
                      width: `${cells.length ? Math.round(cells.reduce((sum, cell) => sum + cell.completionPercent, 0) / cells.length) : 0}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          ["Manage papers", "/admin/papers"],
          ["Manage questions", "/admin/questions"],
          ["Review queue", "/admin/review"],
        ].map(([label, href]) => (
          <Link
            className="border-border bg-surface hover:bg-surface-raised rounded-2xl border p-5 font-semibold transition-colors"
            href={href}
            key={href}
          >
            {label} <span aria-hidden="true">→</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
