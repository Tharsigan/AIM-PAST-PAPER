import { z } from "zod";
import type { Json } from "@/lib/supabase/database.types";

const paragraphSchema = z
  .object({
    type: z.literal("paragraph"),
    text: z.string(),
  })
  .strict();

const mathSchema = z
  .object({
    type: z.literal("math"),
    latex: z.string(),
    display: z.boolean().optional(),
  })
  .strict();

const imageSchema = z
  .object({
    type: z.literal("image"),
    storagePath: z
      .string()
      .regex(
        /^(?!.*\.\.)[a-zA-Z0-9/_-]+\.(?:png|jpe?g|webp)$/i,
        "Question images must use a safe image path.",
      ),
    alt: z.string().min(1),
    caption: z.string().optional(),
    width: z.number().int().positive().max(4096),
    height: z.number().int().positive().max(4096),
  })
  .strict();

const listSchema = z
  .object({
    type: z.literal("list"),
    ordered: z.boolean().optional(),
    items: z.array(z.string()),
  })
  .strict();

const tableSchema = z
  .object({
    type: z.literal("table"),
    headers: z.array(z.string()),
    rows: z.array(z.array(z.string())),
  })
  .strict();

export const inputContentBlockSchema = z.discriminatedUnion("type", [
  paragraphSchema,
  mathSchema,
  imageSchema,
  listSchema,
  tableSchema,
]);

const resolvedImageSchema = z
  .object({
    type: z.literal("image"),
    src: z.string().url(),
    alt: z.string().min(1),
    caption: z.string().optional(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  })
  .strict();

export const contentBlockSchema = z.discriminatedUnion("type", [
  paragraphSchema,
  mathSchema,
  resolvedImageSchema,
  listSchema,
  tableSchema,
]);

export const questionAnswerResultSchema = z
  .object({
    kind: z.enum(["mcq", "structured", "essay"]),
    isCorrect: z.boolean().nullable(),
    correctOptionNumber: z.number().int().min(1).max(5).nullable(),
    answerData: z.array(contentBlockSchema),
    solutionBlocks: z.array(contentBlockSchema),
    markingSchemeBlocks: z.array(contentBlockSchema),
  })
  .strict();

const answerResultSchema = z
  .object({
    kind: z.enum(["mcq", "structured", "essay"]),
    isCorrect: z.boolean().nullable(),
    correctOptionNumber: z.number().int().min(1).max(5).nullable(),
    answerData: z.array(inputContentBlockSchema),
    solutionBlocks: z.array(inputContentBlockSchema),
    markingSchemeBlocks: z.array(inputContentBlockSchema),
  })
  .strict();

export type ContentBlock =
  | z.infer<typeof paragraphSchema>
  | z.infer<typeof mathSchema>
  | (Omit<z.infer<typeof imageSchema>, "storagePath"> & { src: string })
  | z.infer<typeof listSchema>
  | z.infer<typeof tableSchema>;

export function parseContentBlocks(
  value: Json,
  getPublicImageUrl: (storagePath: string) => string,
): ContentBlock[] {
  const parsed = z.array(inputContentBlockSchema).safeParse(value);
  if (!parsed.success) {
    throw new Error("Published question content has an invalid block format.", {
      cause: parsed.error,
    });
  }

  return parsed.data.map((block) => {
    if (block.type !== "image") {
      return block;
    }

    return {
      type: "image",
      src: getPublicImageUrl(block.storagePath),
      alt: block.alt,
      caption: block.caption,
      width: block.width,
      height: block.height,
    };
  });
}

export function parseQuestionAnswerResult(
  value: Json,
  getPublicImageUrl: (storagePath: string) => string,
) {
  const parsed = answerResultSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error("The published question answer has an invalid format.", {
      cause: parsed.error,
    });
  }

  return {
    kind: parsed.data.kind,
    isCorrect: parsed.data.isCorrect,
    correctOptionNumber: parsed.data.correctOptionNumber,
    answerData: parseContentBlocks(parsed.data.answerData, getPublicImageUrl),
    solutionBlocks: parseContentBlocks(
      parsed.data.solutionBlocks,
      getPublicImageUrl,
    ),
    markingSchemeBlocks: parseContentBlocks(
      parsed.data.markingSchemeBlocks,
      getPublicImageUrl,
    ),
  };
}

export function parseStudentPracticeResult(
  value: Json,
  getPublicImageUrl: (storagePath: string) => string,
) {
  const parsed = z
    .object({
      attemptId: z.uuid(),
      result: answerResultSchema,
    })
    .strict()
    .safeParse(value);
  if (!parsed.success) {
    throw new Error("The saved practice response has an invalid format.", {
      cause: parsed.error,
    });
  }

  return {
    attemptId: parsed.data.attemptId,
    result: {
      kind: parsed.data.result.kind,
      isCorrect: parsed.data.result.isCorrect,
      correctOptionNumber: parsed.data.result.correctOptionNumber,
      answerData: parseContentBlocks(
        parsed.data.result.answerData,
        getPublicImageUrl,
      ),
      solutionBlocks: parseContentBlocks(
        parsed.data.result.solutionBlocks,
        getPublicImageUrl,
      ),
      markingSchemeBlocks: parseContentBlocks(
        parsed.data.result.markingSchemeBlocks,
        getPublicImageUrl,
      ),
    },
  };
}
