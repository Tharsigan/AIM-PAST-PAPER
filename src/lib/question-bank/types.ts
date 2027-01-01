import type { Json } from "@/lib/supabase/database.types";
import type { SubjectSlug } from "@/lib/catalog/subjects";
import type { ContentBlock } from "./content";

export type PaperFormat = "mcq" | "structured" | "mixed";
export type QuestionKind = "mcq" | "structured" | "essay";

export type PaperSummary = {
  id: string;
  subjectSlug: SubjectSlug;
  subjectName: string;
  examYear: number;
  paperNumber: number;
  format: PaperFormat;
  questionCount: number;
  translatedQuestionCount: number;
};

export type SyllabusUnit = {
  id: string;
  slug: string;
  code: string | null;
  title: string;
  description: string;
  parentUnitId: string | null;
  questionCount: number;
  sortOrder: number;
};

export type QuestionListItem = {
  id: string;
  slug: string;
  questionNumber: string;
  displayOrder: number;
  parentQuestionId: string | null;
  kind: QuestionKind;
  marks: number | null;
  title: string | null;
  available: boolean;
  contentBlocks: Json | null;
};

export type QuestionOption = {
  optionNumber: number;
  contentBlocks: ContentBlock[];
};

export type QuestionAnswerResult = {
  kind: QuestionKind;
  isCorrect: boolean | null;
  correctOptionNumber: number | null;
  answerData: ContentBlock[];
  solutionBlocks: ContentBlock[];
  markingSchemeBlocks: ContentBlock[];
};

export type RelatedQuestion = {
  id: string;
  slug: string;
  questionNumber: string;
  title: string | null;
  subjectSlug: SubjectSlug;
  examYear: number;
  paperNumber: number;
};

export type PublicPaperPage = {
  paper: PaperSummary;
  questions: QuestionListItem[];
};

export type PublicQuestionPage = PublicPaperPage & {
  question: QuestionListItem;
  contentBlocks: ContentBlock[];
  options: QuestionOption[];
  parentQuestion: QuestionListItem | null;
  subquestions: QuestionListItem[];
  previousQuestion: QuestionListItem | null;
  nextQuestion: QuestionListItem | null;
  relatedQuestions: RelatedQuestion[];
  units: Array<{ slug: string; title: string }>;
};

export type UnitQuestion = {
  id: string;
  slug: string;
  questionNumber: string;
  title: string | null;
  examYear: number;
  paperNumber: number;
};

export type PublicUnitPage = {
  subject: { slug: SubjectSlug; name: string };
  unit: SyllabusUnit;
  questions: UnitQuestion[];
};
