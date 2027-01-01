"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { QuestionMediaUploader } from "@/components/admin/question-media-uploader";
import { inputContentBlockSchema } from "@/lib/question-bank/content";
import type { Json } from "@/lib/supabase/database.types";
import type { Locale } from "@/lib/i18n/config";

type TranslationValue = {
  shortTitle?: string | null;
  contentBlocks: Json;
};

type QuestionEditorValue = {
  id?: string;
  paperId: string;
  parentQuestionId: string | null;
  slug: string;
  questionNumber: string;
  displayOrder: number;
  kind: "mcq" | "structured" | "essay";
  marks: number | null;
  difficulty: "easy" | "medium" | "hard" | null;
  translations: Partial<Record<Locale, TranslationValue>>;
  options: Array<{
    optionNumber: number;
    translations: Partial<Record<Locale, Json>>;
  }>;
  answer?: {
    correctOptionNumber: number | null;
    answerData: Json;
    translations: Partial<
      Record<Locale, { solutionBlocks: Json; markingSchemeBlocks: Json }>
    >;
  };
  unitIds: string[];
};

type PaperOption = {
  id: string;
  subject_id: string;
  exam_year: number;
  paper_number: number;
  subject: { translations: Partial<Record<Locale, string>> } | null;
};

type UnitOption = {
  id: string;
  subjectId: string;
  title: string;
  subjectName: string;
};

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent";
const textAreaClass =
  "min-h-28 w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs leading-5 text-foreground outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent";
const locales: Locale[] = ["en", "ta"];
const emptyBlocks = "[]";
const defaultValue: QuestionEditorValue = {
  paperId: "",
  parentQuestionId: null,
  slug: "",
  questionNumber: "",
  displayOrder: 1,
  kind: "mcq",
  marks: null,
  difficulty: null,
  translations: {},
  options: [],
  answer: {
    correctOptionNumber: null,
    answerData: [],
    translations: {},
  },
  unitIds: [],
};

function blocksText(blocks: Json | undefined) {
  return JSON.stringify(blocks ?? [], null, 2);
}

function parseBlocks(text: string, label: string): Json[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(`${label} must contain valid JSON.`);
  }
  const parsed = inputContentBlockSchema.array().safeParse(value);
  if (!parsed.success) {
    throw new Error(`${label} contains an invalid content block.`);
  }
  return parsed.data;
}

export function QuestionEditor({
  question,
  papers,
  units,
}: {
  question?: QuestionEditorValue;
  papers: PaperOption[];
  units: UnitOption[];
}) {
  const router = useRouter();
  const initial = question ?? defaultValue;
  const [kind, setKind] = useState<QuestionEditorValue["kind"]>(initial.kind);
  const [selectedPaperId, setSelectedPaperId] = useState(initial.paperId);
  const [selectedUnitIds, setSelectedUnitIds] = useState(initial.unitIds);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const selectedPaper = papers.find((paper) => paper.id === selectedPaperId);
  const matchingUnits = units.filter(
    (unit) => unit.subjectId === selectedPaper?.subject_id,
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const translations: QuestionEditorValue["translations"] = {};
      const answerTranslations: NonNullable<
        QuestionEditorValue["answer"]
      >["translations"] = {};
      for (const locale of locales) {
        translations[locale] = {
          shortTitle: String(data.get(`${locale}Title`) ?? "").trim() || null,
          contentBlocks: parseBlocks(
            String(data.get(`${locale}Statement`) ?? emptyBlocks),
            `${locale.toUpperCase()} statement`,
          ),
        };
        answerTranslations[locale] = {
          solutionBlocks: parseBlocks(
            String(data.get(`${locale}Solution`) ?? emptyBlocks),
            `${locale.toUpperCase()} solution`,
          ),
          markingSchemeBlocks: parseBlocks(
            String(data.get(`${locale}Marking`) ?? emptyBlocks),
            `${locale.toUpperCase()} marking scheme`,
          ),
        };
      }

      const submittedKind = String(
        data.get("kind"),
      ) as QuestionEditorValue["kind"];
      const options =
        submittedKind === "mcq"
          ? Array.from({ length: 5 }, (_, index) => {
              const optionNumber = index + 1;
              const translated: Partial<Record<Locale, Json>> = {};
              locales.forEach((locale) => {
                translated[locale] = parseBlocks(
                  String(
                    data.get(`${locale}Option${optionNumber}`) ?? emptyBlocks,
                  ),
                  `${locale.toUpperCase()} option ${optionNumber}`,
                );
              });
              return { optionNumber, translations: translated };
            })
          : [];

      const unitIds = data
        .getAll("unitIds")
        .map(String)
        .filter((unitId) => unitId.length > 0);
      const marksText = String(data.get("marks") ?? "").trim();
      const difficultyText = String(data.get("difficulty") ?? "");
      const payload = {
        paperId: String(data.get("paperId") ?? ""),
        parentQuestionId:
          String(data.get("parentQuestionId") ?? "").trim() || null,
        slug: String(data.get("slug") ?? "").trim(),
        questionNumber: String(data.get("questionNumber") ?? "").trim(),
        displayOrder: Number(data.get("displayOrder")),
        kind: submittedKind,
        marks: marksText ? Number(marksText) : null,
        difficulty:
          difficultyText === "easy" ||
          difficultyText === "medium" ||
          difficultyText === "hard"
            ? difficultyText
            : null,
        translations,
        options,
        answer: {
          correctOptionNumber:
            submittedKind === "mcq"
              ? Number(data.get("correctOptionNumber")) || null
              : null,
          answerData: parseBlocks(
            String(data.get("answerData") ?? emptyBlocks),
            "Answer data",
          ),
          translations: answerTranslations,
        },
        unitIds,
      };

      setBusy(true);
      const response = await fetch(
        question
          ? `/api/admin/questions/${question.id}`
          : "/api/admin/questions",
        {
          method: question ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = (await response.json()) as {
        error?: string;
        issues?: Array<{ path: string; message: string }>;
      };
      if (!response.ok) {
        setMessage(
          result.issues
            ?.map((issue) => `${issue.path}: ${issue.message}`)
            .join(" ") ||
            result.error ||
            "Could not save this question.",
        );
        return;
      }
      router.push("/admin/questions");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The question could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-6" onSubmit={submit}>
      <section className="border-border bg-surface grid gap-4 rounded-2xl border p-5 sm:grid-cols-2 sm:p-7">
        <label className="space-y-2 text-sm font-medium sm:col-span-2">
          Paper
          <select
            className={fieldClass}
            name="paperId"
            onChange={(event) => {
              setSelectedPaperId(event.currentTarget.value);
              setSelectedUnitIds([]);
            }}
            required
            value={selectedPaperId}
          >
            <option disabled value="">
              Choose a paper
            </option>
            {papers.map((paper) => (
              <option key={paper.id} value={paper.id}>
                {paper.subject?.translations.en ?? "Subject"} ·{" "}
                {paper.exam_year} · Paper {paper.paper_number}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-2 text-sm font-medium">
          Question number
          <input
            className={fieldClass}
            defaultValue={initial.questionNumber}
            maxLength={32}
            name="questionNumber"
            required
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Slug (stable URL identifier)
          <input
            className={fieldClass}
            defaultValue={initial.slug}
            name="slug"
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            required
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Display order
          <input
            className={fieldClass}
            defaultValue={initial.displayOrder}
            min={1}
            name="displayOrder"
            required
            type="number"
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Question type
          <select
            className={fieldClass}
            defaultValue={initial.kind}
            name="kind"
            onChange={(event) =>
              setKind(event.currentTarget.value as QuestionEditorValue["kind"])
            }
          >
            <option value="mcq">Multiple choice</option>
            <option value="structured">Structured</option>
            <option value="essay">Essay</option>
          </select>
        </label>
        <label className="space-y-2 text-sm font-medium">
          Marks (optional)
          <input
            className={fieldClass}
            defaultValue={initial.marks ?? ""}
            min={0}
            max={999}
            name="marks"
            type="number"
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Difficulty (optional)
          <select
            className={fieldClass}
            defaultValue={initial.difficulty ?? ""}
            name="difficulty"
          >
            <option value="">Not rated</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="space-y-2 text-sm font-medium sm:col-span-2">
          Parent question ID (for subquestions, optional)
          <input
            className={fieldClass}
            defaultValue={initial.parentQuestionId ?? ""}
            name="parentQuestionId"
          />
        </label>
        <label className="space-y-2 text-sm font-medium sm:col-span-2">
          Syllabus units
          <select
            className={`${fieldClass} min-h-32`}
            multiple
            name="unitIds"
            onChange={(event) => {
              setSelectedUnitIds(
                Array.from(
                  event.currentTarget.selectedOptions,
                  (option) => option.value,
                ),
              );
            }}
            value={selectedUnitIds}
          >
            {matchingUnits.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.subjectName} · {unit.title}
              </option>
            ))}
          </select>
          <span className="text-muted block text-xs font-normal">
            Use Ctrl / Command to select multiple units.
          </span>
        </label>
      </section>

      {locales.map((locale) => (
        <section
          className="border-border bg-surface space-y-4 rounded-2xl border p-5 sm:p-7"
          key={locale}
        >
          <h2 className="text-lg font-semibold">
            {locale === "en" ? "English content" : "Tamil content"}
          </h2>
          <QuestionMediaUploader />
          <label className="block space-y-2 text-sm font-medium">
            Short title (optional)
            <input
              className={fieldClass}
              defaultValue={initial.translations[locale]?.shortTitle ?? ""}
              name={`${locale}Title`}
            />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            Question statement — content-block JSON
            <textarea
              className={textAreaClass}
              defaultValue={blocksText(
                initial.translations[locale]?.contentBlocks,
              )}
              name={`${locale}Statement`}
              spellCheck={false}
            />
            <span className="text-muted block text-xs font-normal">
              Example: [{"{"}
              &quot;type&quot;:&quot;paragraph&quot;,&quot;text&quot;:&quot;Question
              text&quot;{"}"}]. Supports paragraph, math, image, list, and table
              blocks.
            </span>
          </label>
          {kind === "mcq" && (
            <div className="border-border space-y-4 border-t pt-4">
              <h3 className="font-semibold">Five answer options — MCQ only</h3>
              {Array.from({ length: 5 }, (_, index) => {
                const optionNumber = index + 1;
                const option = initial.options.find(
                  (item) => item.optionNumber === optionNumber,
                );
                return (
                  <label
                    className="block space-y-2 text-sm font-medium"
                    key={optionNumber}
                  >
                    Option {optionNumber}
                    <textarea
                      className={textAreaClass}
                      defaultValue={blocksText(option?.translations[locale])}
                      name={`${locale}Option${optionNumber}`}
                      spellCheck={false}
                    />
                  </label>
                );
              })}
            </div>
          )}
          <div className="border-border grid gap-4 border-t pt-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium sm:col-span-2">
              Worked solution — content-block JSON
              <textarea
                className={textAreaClass}
                defaultValue={blocksText(
                  initial.answer?.translations[locale]?.solutionBlocks,
                )}
                name={`${locale}Solution`}
                spellCheck={false}
              />
            </label>
            <label className="space-y-2 text-sm font-medium sm:col-span-2">
              Marking scheme — content-block JSON
              <textarea
                className={textAreaClass}
                defaultValue={blocksText(
                  initial.answer?.translations[locale]?.markingSchemeBlocks,
                )}
                name={`${locale}Marking`}
                spellCheck={false}
              />
            </label>
          </div>
        </section>
      ))}

      <section className="border-border bg-surface grid gap-4 rounded-2xl border p-5 sm:grid-cols-2 sm:p-7">
        <label className="space-y-2 text-sm font-medium">
          Correct option
          <select
            className={fieldClass}
            defaultValue={initial.answer?.correctOptionNumber ?? ""}
            name="correctOptionNumber"
          >
            <option value="">Not set</option>
            {Array.from({ length: 5 }, (_, index) => (
              <option key={index + 1} value={index + 1}>
                {index + 1}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-2 text-sm font-medium sm:col-span-2">
          Structured answer data — content-block JSON
          <textarea
            className={textAreaClass}
            defaultValue={blocksText(initial.answer?.answerData)}
            name="answerData"
            spellCheck={false}
          />
        </label>
      </section>

      {message && (
        <p
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
          role="alert"
        >
          {message}
        </p>
      )}
      <button
        className="bg-accent min-h-11 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60"
        disabled={busy}
        type="submit"
      >
        {busy
          ? "Saving…"
          : question
            ? "Save draft question"
            : "Create draft question"}
      </button>
    </form>
  );
}

export type { QuestionEditorValue };
