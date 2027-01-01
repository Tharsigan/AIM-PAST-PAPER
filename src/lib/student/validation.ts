import { z } from "zod";
import { subjectSlugs } from "../catalog/subject-slugs.ts";
import { isLocale } from "../i18n/config.ts";

export const studentProfileInputSchema = z
  .object({
    displayName: z.string().trim().min(1).max(120),
    preferredLocale: z.string().refine(isLocale),
    preferredSubjectId: z.uuid().nullable(),
  })
  .strict();

export const studentExamStartSchema = z
  .object({
    paperId: z.uuid(),
    locale: z.string().refine(isLocale),
  })
  .strict();

export const studentExamAnswerSchema = z
  .object({
    questionId: z.uuid(),
    optionNumber: z.number().int().min(1).max(5).nullable(),
    writtenResponse: z.string().max(10000).nullable(),
  })
  .strict()
  .refine(
    (answer) =>
      !(answer.optionNumber !== null && answer.writtenResponse !== null),
  );

export const studentCollectionInputSchema = z
  .object({ name: z.string().trim().min(1).max(80) })
  .strict();

export const questionSearchParamsSchema = z
  .object({
    query: z.string().trim().max(120).optional(),
    subject: z.enum(subjectSlugs).optional(),
    year: z.coerce.number().int().min(2016).max(2026).optional(),
    unit: z.uuid().optional(),
    kind: z.enum(["mcq", "structured", "essay"]).optional(),
    difficulty: z.enum(["easy", "medium", "hard"]).optional(),
    language: z.string().refine(isLocale).default("en"),
    page: z.coerce.number().int().min(1).max(251).default(1),
  })
  .strict();
