export const subjectSlugs = [
  "physics",
  "combined-mathematics",
  "pure-mathematics",
  "applied-mathematics",
  "chemistry",
] as const;

export type SubjectSlug = (typeof subjectSlugs)[number];
