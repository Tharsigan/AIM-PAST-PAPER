import { z } from "zod";
import { inputContentBlockSchema } from "../question-bank/content.ts";

const localizedQuestionSchema = z
  .object({
    shortTitle: z.string().trim().max(160).optional(),
    contentBlocks: z.array(inputContentBlockSchema).max(200),
  })
  .strict();

const localizedBlocksSchema = z.array(inputContentBlockSchema).max(200);

const answerTranslationSchema = z
  .object({
    solutionBlocks: localizedBlocksSchema,
    markingSchemeBlocks: localizedBlocksSchema,
  })
  .strict();

const optionSchema = z
  .object({
    optionNumber: z.number().int().min(1).max(5),
    translations: z
      .object({
        en: localizedBlocksSchema.optional(),
        ta: localizedBlocksSchema.optional(),
      })
      .strict(),
  })
  .strict();

export const paperInputSchema = z
  .object({
    subjectId: z.uuid(),
    examYear: z.number().int().min(2016).max(2026),
    paperNumber: z.number().int().min(1).max(2),
    paperFormat: z.enum(["mcq", "structured", "mixed"]),
    languages: z
      .array(z.enum(["en", "ta"]))
      .min(1)
      .max(2),
    isPublished: z.boolean().default(false),
  })
  .strict();

export const questionInputSchema = z
  .object({
    paperId: z.uuid(),
    parentQuestionId: z.uuid().nullable().default(null),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    questionNumber: z.string().trim().min(1).max(32),
    displayOrder: z.number().int().positive(),
    kind: z.enum(["mcq", "structured", "essay"]),
    marks: z.number().int().min(0).max(999).nullable().default(null),
    difficulty: z.enum(["easy", "medium", "hard"]).nullable().default(null),
    translations: z
      .object({
        en: localizedQuestionSchema.optional(),
        ta: localizedQuestionSchema.optional(),
      })
      .strict()
      .default({}),
    options: z.array(optionSchema).max(5).default([]),
    answer: z
      .object({
        correctOptionNumber: z
          .number()
          .int()
          .min(1)
          .max(5)
          .nullable()
          .optional(),
        answerData: localizedBlocksSchema.default([]),
        translations: z
          .object({
            en: answerTranslationSchema.optional(),
            ta: answerTranslationSchema.optional(),
          })
          .strict()
          .default({}),
      })
      .strict()
      .optional(),
    unitIds: z.array(z.uuid()).max(50).default([]),
  })
  .strict()
  .superRefine((question, context) => {
    if (question.kind !== "mcq") {
      return;
    }

    if (
      question.options.length !== 5 ||
      new Set(question.options.map((option) => option.optionNumber)).size !== 5
    ) {
      context.addIssue({
        code: "custom",
        message: "MCQ content must include exactly five distinct options.",
        path: ["options"],
      });
    }
  });

export const questionWorkflowInputSchema = z
  .object({
    workflowStatus: z.enum(["draft", "review", "approved", "published"]),
  })
  .strict();

export const syllabusVersionInputSchema = z
  .object({
    subjectId: z.uuid(),
    versionLabel: z.string().trim().min(1).max(120),
    isActive: z.boolean().default(false),
  })
  .strict();

export const syllabusUnitInputSchema = z
  .object({
    syllabusVersionId: z.uuid(),
    parentUnitId: z.uuid().nullable().default(null),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    unitCode: z.string().trim().max(64).nullable().default(null),
    sortOrder: z.number().int().min(0).default(0),
    isPublished: z.boolean().default(false),
    translations: z
      .object({
        en: z
          .object({
            title: z.string().trim().min(1).max(240),
            description: z.string().max(5000).default(""),
          })
          .strict()
          .optional(),
        ta: z
          .object({
            title: z.string().trim().min(1).max(240),
            description: z.string().max(5000).default(""),
          })
          .strict()
          .optional(),
      })
      .strict()
      .default({}),
  })
  .strict();

export const paperSourceInputSchema = z
  .object({
    sourceName: z.string().trim().min(1).max(240),
    fileName: z
      .string()
      .trim()
      .min(5)
      .max(255)
      .regex(/\.pdf$/i, "Source document must be a PDF."),
    storagePath: z.string().min(1).max(512),
    authorizationNote: z.string().trim().min(5).max(2000),
  })
  .strict();
