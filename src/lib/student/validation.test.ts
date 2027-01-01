import assert from "node:assert/strict";
import test from "node:test";
import {
  questionSearchParamsSchema,
  studentExamAnswerSchema,
  studentExamStartSchema,
  studentProfileInputSchema,
} from "./validation.ts";
import { formatRemainingTime, getRemainingSeconds } from "./exam-time.ts";

test("student profile accepts only supported languages and bounded names", () => {
  const valid = studentProfileInputSchema.safeParse({
    displayName: "A/L student",
    preferredLocale: "ta",
    preferredSubjectId: null,
  });
  assert.equal(valid.success, true);

  const unsupportedLanguage = studentProfileInputSchema.safeParse({
    displayName: "Student",
    preferredLocale: "fr",
    preferredSubjectId: null,
  });
  assert.equal(unsupportedLanguage.success, false);

  const longName = studentProfileInputSchema.safeParse({
    displayName: "x".repeat(121),
    preferredLocale: "en",
    preferredSubjectId: null,
  });
  assert.equal(longName.success, false);
});

test("question search validates every supported filter and pagination bound", () => {
  const valid = questionSearchParamsSchema.safeParse({
    query: "wave",
    subject: "physics",
    year: "2022",
    language: "ta",
    page: "2",
  });
  assert.equal(valid.success, true);

  const invalidPage = questionSearchParamsSchema.safeParse({
    language: "en",
    page: "252",
  });
  assert.equal(invalidPage.success, false);

  const invalidSubject = questionSearchParamsSchema.safeParse({
    subject: "unknown",
    language: "en",
  });
  assert.equal(invalidSubject.success, false);
});

test("exam answer input cannot mix MCQ selection with written response", () => {
  const validChoice = studentExamAnswerSchema.safeParse({
    questionId: "4bff1f15-d981-4f78-b21e-7d8de8702000",
    optionNumber: 5,
    writtenResponse: null,
  });
  assert.equal(validChoice.success, true);

  const mixedAnswer = studentExamAnswerSchema.safeParse({
    questionId: "4bff1f15-d981-4f78-b21e-7d8de8702000",
    optionNumber: 2,
    writtenResponse: "working",
  });
  assert.equal(mixedAnswer.success, false);
});

test("exam creation validates paper and locale", () => {
  assert.equal(
    studentExamStartSchema.safeParse({
      paperId: "4bff1f15-d981-4f78-b21e-7d8de8702000",
      locale: "en",
    }).success,
    true,
  );
  assert.equal(
    studentExamStartSchema.safeParse({
      paperId: "not-a-uuid",
      locale: "en",
    }).success,
    false,
  );
});

test("countdown clamps expired deadlines and formats hours", () => {
  assert.equal(
    getRemainingSeconds(
      "2027-01-01T12:00:00.000Z",
      Date.parse("2027-01-01T12:00:00.000Z"),
    ),
    0,
  );
  assert.equal(
    getRemainingSeconds(
      "2027-01-01T12:00:01.100Z",
      Date.parse("2027-01-01T12:00:00.000Z"),
    ),
    2,
  );
  assert.equal(formatRemainingTime(3661), "01:01:01");
});
