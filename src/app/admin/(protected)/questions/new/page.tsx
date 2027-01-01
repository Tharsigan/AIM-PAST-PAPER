import Link from "next/link";
import { QuestionEditor } from "@/components/admin/question-editor";
import { getCurrentAdmin } from "@/lib/admin/auth";
import { hasAdminPermission } from "@/lib/admin/authorization";
import { getAdminPaperList, getAdminSyllabusData } from "@/lib/admin/data";

export default async function NewQuestionPage() {
  const [admin, papers, syllabus] = await Promise.all([
    getCurrentAdmin(),
    getAdminPaperList(),
    getAdminSyllabusData(),
  ]);
  const canEdit = Boolean(
    admin && hasAdminPermission(admin.role, "content:write"),
  );
  const units = syllabus.units.flatMap((unit) => {
    const title = unit.translations.en?.title ?? unit.translations.ta?.title;
    return title && unit.version?.subject
      ? [
          {
            id: unit.id,
            subjectId: unit.version.subject_id,
            title,
            subjectName:
              unit.version.subject.translations.en ?? unit.version.subject.slug,
          },
        ]
      : [];
  });
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <Link
          className="text-accent text-sm font-semibold hover:underline"
          href="/admin/questions"
        >
          ← Question management
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">
          Create a draft question
        </h1>
        <p className="text-muted mt-2 text-sm">
          Use JSON content blocks for mathematical notation, diagrams, tables,
          lists, and paragraphs. Content is validated before saving.
        </p>
      </header>
      {!papers.length ? (
        <p className="border-border bg-surface rounded-2xl border p-6 text-sm">
          Create a paper before adding questions.{" "}
          <Link
            className="text-accent font-semibold underline"
            href="/admin/papers/new"
          >
            Create paper
          </Link>
        </p>
      ) : canEdit ? (
        <QuestionEditor papers={papers} units={units} />
      ) : (
        <p className="border-border rounded-xl border p-4 text-sm">
          Your role cannot create questions.
        </p>
      )}
    </div>
  );
}
