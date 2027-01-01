import Link from "next/link";
import { notFound } from "next/navigation";
import {
  QuestionEditor,
  type QuestionEditorValue,
} from "@/components/admin/question-editor";
import { WorkflowActions } from "@/components/admin/workflow-actions";
import { getCurrentAdmin } from "@/lib/admin/auth";
import { hasAdminPermission } from "@/lib/admin/authorization";
import {
  getAdminPaperList,
  getAdminQuestion,
  getAdminSyllabusData,
} from "@/lib/admin/data";
import { RichContent } from "@/components/question-bank/rich-content";
import { parseContentBlocks } from "@/lib/question-bank/content";
import type { Json } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function prepareEditorValue(
  record: NonNullable<Awaited<ReturnType<typeof getAdminQuestion>>>,
): QuestionEditorValue {
  const translations: QuestionEditorValue["translations"] = {};
  record.translations.forEach((translation) => {
    const locale = translation.locale_code;
    translations[locale] = {
      shortTitle: translation.short_title,
      contentBlocks: translation.content_blocks,
    };
  });
  const options = record.options.map((option) => {
    const optionTranslations: Partial<Record<"en" | "ta", Json>> = {};
    record.optionTranslations.forEach((translation) => {
      if (translation.option_number === option.option_number) {
        optionTranslations[translation.locale_code] =
          translation.content_blocks;
      }
    });
    return {
      optionNumber: option.option_number,
      translations: optionTranslations,
    };
  });
  const answerTranslations: NonNullable<
    QuestionEditorValue["answer"]
  >["translations"] = {};
  record.answerTranslations.forEach((translation) => {
    answerTranslations[translation.locale_code] = {
      solutionBlocks: translation.solution_blocks,
      markingSchemeBlocks: translation.marking_scheme_blocks,
    };
  });
  return {
    id: record.question.id,
    paperId: record.question.paper_id,
    parentQuestionId: record.question.parent_question_id,
    slug: record.question.slug,
    questionNumber: record.question.question_number,
    displayOrder: record.question.display_order,
    kind: record.question.kind,
    marks: record.question.marks,
    difficulty: record.question.difficulty,
    translations,
    options,
    answer: record.answer
      ? {
          correctOptionNumber: record.answer.correct_option_number,
          answerData: record.answer.answer_data,
          translations: answerTranslations,
        }
      : undefined,
    unitIds: record.unitIds,
  };
}

export default async function AdminQuestionDetailPage({
  params,
}: {
  params: Promise<{ questionId: string }>;
}) {
  const { questionId } = await params;
  const [admin, papers, syllabus] = await Promise.all([
    getCurrentAdmin(),
    getAdminPaperList(),
    getAdminSyllabusData(),
  ]);
  const record = await getAdminQuestion(
    questionId,
    admin?.role !== "publisher",
  );
  if (!record) notFound();
  const supabase = createSupabaseServerClient();
  const getImageUrl = (path: string) =>
    supabase.storage.from("question-media").getPublicUrl(path).data.publicUrl;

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
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Question {record.question.question_number}
            </h1>
            <p className="text-muted mt-2 text-sm">
              Workflow:{" "}
              <span className="text-foreground font-semibold capitalize">
                {record.question.workflow_status}
              </span>
            </p>
          </div>
          {admin && (
            <WorkflowActions
              questionId={questionId}
              role={admin.role}
              status={record.question.workflow_status}
            />
          )}
        </div>
      </header>
      {record.question.workflow_status === "draft" && canEdit ? (
        <QuestionEditor
          papers={papers}
          question={prepareEditorValue(record)}
          units={units}
        />
      ) : (
        <section className="border-border bg-surface rounded-2xl border p-5 sm:p-7">
          <p className="text-muted text-sm leading-6">
            Content editing is available only while a question is a draft. Move
            it back to draft before making changes.
          </p>
          <div className="mt-6 space-y-5">
            {record.translations.map((translation) => {
              const optionTranslations = record.optionTranslations.filter(
                (optionTranslation) =>
                  optionTranslation.locale_code === translation.locale_code,
              );
              return (
                <article
                  className="border-border rounded-xl border p-4 sm:p-5"
                  key={translation.locale_code}
                >
                  <h2 className="mb-4 font-semibold">
                    {translation.locale_code === "en" ? "English" : "Tamil"}{" "}
                    question
                  </h2>
                  <RichContent
                    blocks={parseContentBlocks(
                      translation.content_blocks,
                      getImageUrl,
                    )}
                  />
                  {record.question.kind === "mcq" && (
                    <ol className="mt-5 list-inside list-[upper-alpha] space-y-3">
                      {record.options.map((option) => {
                        const content = optionTranslations.find(
                          (item) => item.option_number === option.option_number,
                        );
                        return (
                          <li
                            className="bg-background rounded-lg p-3"
                            key={option.option_number}
                          >
                            <RichContent
                              blocks={parseContentBlocks(
                                content?.content_blocks ?? [],
                                getImageUrl,
                              )}
                            />
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </article>
              );
            })}
          </div>
          {record.answer && admin?.role !== "publisher" && (
            <section className="border-accent/30 bg-accent-soft/30 mt-6 space-y-3 rounded-xl border p-4 sm:p-5">
              <h2 className="font-semibold">
                Answer key — authorised staff only
              </h2>
              {record.answer.correct_option_number && (
                <p className="text-sm">
                  Correct option:{" "}
                  <strong>{record.answer.correct_option_number}</strong>
                </p>
              )}
              {Array.isArray(record.answer.answer_data) &&
                record.answer.answer_data.length > 0 && (
                  <RichContent
                    blocks={parseContentBlocks(
                      record.answer.answer_data,
                      getImageUrl,
                    )}
                  />
                )}
              {record.answerTranslations.map((translation) => (
                <div
                  className="border-border space-y-3 border-t pt-4"
                  key={translation.locale_code}
                >
                  <h3 className="text-sm font-semibold">
                    {translation.locale_code === "en" ? "English" : "Tamil"}{" "}
                    solution
                  </h3>
                  <RichContent
                    blocks={parseContentBlocks(
                      translation.solution_blocks,
                      getImageUrl,
                    )}
                  />
                  {Array.isArray(translation.marking_scheme_blocks) &&
                    translation.marking_scheme_blocks.length > 0 && (
                      <div>
                        <h4 className="mb-2 text-sm font-semibold">
                          Marking scheme
                        </h4>
                        <RichContent
                          blocks={parseContentBlocks(
                            translation.marking_scheme_blocks,
                            getImageUrl,
                          )}
                        />
                      </div>
                    )}
                </div>
              ))}
            </section>
          )}
          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Question type</dt>
              <dd className="mt-1 font-semibold capitalize">
                {record.question.kind}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Paper</dt>
              <dd className="mt-1 font-semibold">{record.question.paper_id}</dd>
            </div>
            {record.question.approved_at && (
              <div>
                <dt className="text-muted">Approved at</dt>
                <dd className="mt-1">
                  {new Date(record.question.approved_at).toLocaleString()}
                </dd>
              </div>
            )}
            {record.question.published_at && (
              <div>
                <dt className="text-muted">Published at</dt>
                <dd className="mt-1">
                  {new Date(record.question.published_at).toLocaleString()}
                </dd>
              </div>
            )}
          </dl>
        </section>
      )}
    </div>
  );
}
