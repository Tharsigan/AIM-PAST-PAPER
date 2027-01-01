import assert from "node:assert/strict";
import test from "node:test";
import { paperSourceInputSchema, questionInputSchema } from "./validation.ts";

const block = { type: "paragraph", text: "Authorised question text" };
const validMcq = {
  paperId: "d9428888-122b-4b6d-8d65-8f08d67a0f11",
  parentQuestionId: null,
  slug: "question-1",
  questionNumber: "1",
  displayOrder: 1,
  kind: "mcq",
  marks: null,
  translations: { en: { contentBlocks: [block] } },
  options: Array.from({ length: 5 }, (_, index) => ({
    optionNumber: index + 1,
    translations: { en: [block] },
  })),
  answer: {
    correctOptionNumber: 1,
    answerData: [],
    translations: { en: { solutionBlocks: [block], markingSchemeBlocks: [] } },
  },
  unitIds: [],
};

test("MCQs require exactly five distinct options", () => {
  assert.equal(questionInputSchema.safeParse(validMcq).success, true);
  assert.equal(
    questionInputSchema.safeParse({
      ...validMcq,
      options: validMcq.options.slice(0, 4),
    }).success,
    false,
  );
  const duplicateOptions = validMcq.options.map((option) => ({ ...option }));
  duplicateOptions[4] = { ...duplicateOptions[4], optionNumber: 4 };
  assert.equal(
    questionInputSchema.safeParse({ ...validMcq, options: duplicateOptions })
      .success,
    false,
  );
});

test("question content rejects unsupported block types", () => {
  const invalid = {
    ...validMcq,
    translations: {
      en: { contentBlocks: [{ type: "html", text: "<script>" }] },
    },
  };
  assert.equal(questionInputSchema.safeParse(invalid).success, false);
});

test("question editor schema accepts structured questions without options", () => {
  const structured = {
    ...validMcq,
    kind: "structured",
    options: [],
    marks: 10,
  };
  assert.equal(questionInputSchema.safeParse(structured).success, true);
});

test("source document metadata requires a PDF filename", () => {
  const source = {
    sourceName: "Authorised paper",
    fileName: "paper.pdf",
    storagePath:
      "d9428888-122b-4b6d-8d65-8f08d67a0f11/11111111-2222-4333-8444-555555555555-paper.pdf",
    authorizationNote: "Permission verified by the administrator.",
  };
  assert.equal(paperSourceInputSchema.safeParse(source).success, true);
  assert.equal(
    paperSourceInputSchema.safeParse({ ...source, fileName: "paper.exe" })
      .success,
    false,
  );
});
