"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Atom,
  BookOpen,
  Compass,
  FileCheck2,
  FlaskConical,
  Layers,
  Sigma,
} from "lucide-react";
import type { Subject } from "@/lib/catalog/subjects";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";
import type { PaperSummary, SyllabusUnit } from "@/lib/question-bank/types";

type Messages = ReturnType<typeof getMessages>;

const subjectThemes: Record<
  string,
  { accent: string; soft: string; badge: string; icon: typeof Atom }
> = {
  physics: {
    accent: "bg-emerald-700 text-white",
    soft: "border-emerald-700/20 bg-emerald-50 dark:bg-emerald-950/30",
    badge: "text-emerald-700 dark:text-emerald-300",
    icon: Atom,
  },
  chemistry: {
    accent: "bg-slate-800 text-white",
    soft: "border-slate-700/20 bg-slate-50 dark:bg-slate-900/40",
    badge: "text-slate-700 dark:text-slate-300",
    icon: FlaskConical,
  },
  "combined-mathematics": {
    accent: "bg-indigo-700 text-white",
    soft: "border-indigo-700/20 bg-indigo-50 dark:bg-indigo-950/30",
    badge: "text-indigo-700 dark:text-indigo-300",
    icon: Sigma,
  },
};

export function ExamHomeDashboard({
  locale,
  messages,
  subjects,
  papers,
  units,
}: {
  locale: Locale;
  messages: Messages;
  subjects: Subject[];
  papers: PaperSummary[];
  units: Array<SyllabusUnit & { subjectSlug: string }>;
}) {
  const coreSubjects = subjects.filter((s) =>
    ["physics", "chemistry", "combined-mathematics"].includes(s.slug),
  );
  const [activeSubject, setActiveSubject] = useState<string>(
    coreSubjects[0]?.slug ?? "physics",
  );

  const currentSubject =
    coreSubjects.find((s) => s.slug === activeSubject) ?? coreSubjects[0];
  const theme = subjectThemes[activeSubject] ?? subjectThemes.physics;
  const SubjectIcon = theme.icon;

  const subjectPapers = papers.filter((p) => p.subjectSlug === activeSubject);
  const subjectUnits = units.filter((u) => u.subjectSlug === activeSubject);
  const totalQuestions = subjectPapers.reduce(
    (sum, p) => sum + p.translatedQuestionCount,
    0,
  );
  const years = Array.from(new Set(subjectPapers.map((p) => p.examYear))).sort(
    (a, b) => b - a,
  );

  return (
    <div className="space-y-8">
      {/* Subject Tabs + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          aria-label={messages.header.subjects}
          className="border-border bg-surface inline-flex flex-wrap gap-1.5 rounded-2xl border p-1.5"
          role="tablist"
        >
          {coreSubjects.map((subject) => {
            const isSelected = subject.slug === activeSubject;
            const itemTheme =
              subjectThemes[subject.slug] ?? subjectThemes.physics;
            const Icon = itemTheme.icon;
            return (
              <button
                aria-selected={isSelected}
                className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
                  isSelected
                    ? itemTheme.accent
                    : "text-muted hover:text-foreground hover:bg-surface-raised"
                }`}
                key={subject.slug}
                role="tab"
                type="button"
                onClick={() => setActiveSubject(subject.slug)}
              >
                <Icon aria-hidden="true" size={16} />
                {subject.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            className="bg-accent text-accent-foreground hover:bg-accent-hover inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors"
            href={`/${locale}/practice?subject=${activeSubject}`}
          >
            <FileCheck2 aria-hidden="true" size={16} />
            {messages.home.paperPracticeTitle}
          </Link>
          <Link
            className="border-border bg-surface text-foreground hover:bg-surface-raised inline-flex min-h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors"
            href={`/${locale}/simulations`}
          >
            <Compass aria-hidden="true" size={16} />
            {messages.header.simulations}
          </Link>
        </div>
      </div>

      {/* Subject Hero & Real Stats Banner */}
      {currentSubject ? (
        <section className={`rounded-3xl border p-6 sm:p-8 ${theme.soft}`}>
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex size-8 items-center justify-center rounded-xl ${theme.accent}`}
                >
                  <SubjectIcon aria-hidden="true" size={18} />
                </span>
                <span className={`text-xs font-bold uppercase ${theme.badge}`}>
                  {messages.home.eyebrow}
                </span>
              </div>
              <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
                {currentSubject.name}
              </h1>
              <p className="text-muted text-sm leading-6 sm:text-base">
                {currentSubject.description}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="border-border bg-surface rounded-2xl border px-4 py-3 text-center">
                <p className="text-foreground text-xl font-bold tabular-nums">
                  {subjectPapers.length}
                </p>
                <p className="text-muted text-xs">
                  {messages.subjects.publishedPapers}
                </p>
              </div>
              <div className="border-border bg-surface rounded-2xl border px-4 py-3 text-center">
                <p className="text-foreground text-xl font-bold tabular-nums">
                  {totalQuestions}
                </p>
                <p className="text-muted text-xs">
                  {messages.subjects.publishedQuestions}
                </p>
              </div>
              <div className="border-border bg-surface rounded-2xl border px-4 py-3 text-center">
                <p className="text-foreground text-xl font-bold tabular-nums">
                  {subjectUnits.length}
                </p>
                <p className="text-muted text-xs">
                  {messages.subjects.publishedUnits}
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Horizontal Scrollable Papers Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-foreground text-lg font-semibold">
            {messages.home.recentPapers}
          </h2>
          <Link
            className="text-accent inline-flex items-center gap-1 text-sm font-semibold hover:underline"
            href={`/${locale}/${activeSubject}`}
          >
            {messages.subjects.viewPaper}
            <ArrowRight aria-hidden="true" size={14} />
          </Link>
        </div>

        {subjectPapers.length === 0 ? (
          <div className="border-border bg-surface rounded-2xl border p-6">
            <p className="text-foreground font-medium">
              {messages.subjects.noPapers}
            </p>
            <p className="text-muted mt-1 text-sm">
              {messages.subjects.foundationNote}{" "}
              <Link
                className="text-accent font-semibold hover:underline"
                href={`/${locale}/coverage`}
              >
                {messages.header.coverage} →
              </Link>
            </p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2">
            {years.map((year) => {
              const yearPapers = subjectPapers.filter(
                (p) => p.examYear === year,
              );
              return (
                <div
                  className="border-border bg-surface flex w-56 shrink-0 flex-col justify-between rounded-2xl border p-4"
                  key={year}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-foreground text-2xl font-bold tabular-nums">
                        {year}
                      </span>
                      <span className="bg-surface-raised text-muted rounded-full px-2.5 py-0.5 text-xs font-semibold">
                        {yearPapers.reduce(
                          (acc, p) => acc + p.translatedQuestionCount,
                          0,
                        )}{" "}
                        Q
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {yearPapers.map((paper) => (
                        <Link
                          className="border-border hover:border-accent hover:bg-accent-soft rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
                          href={`/${locale}/${activeSubject}/${year}/paper-${paper.paperNumber}`}
                          key={paper.id}
                        >
                          {messages.subjects.paperLabel.replace(
                            "{number}",
                            String(paper.paperNumber),
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Syllabus Units List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-foreground flex items-center gap-2 text-lg font-semibold">
            <Layers aria-hidden="true" size={18} />
            {messages.subjects.syllabusUnits}
          </h2>
          <Link
            className="text-accent inline-flex items-center gap-1 text-sm font-semibold hover:underline"
            href={`/${locale}/questions?subject=${activeSubject}`}
          >
            {messages.student.searchTitle}
            <ArrowRight aria-hidden="true" size={14} />
          </Link>
        </div>

        {subjectUnits.length === 0 ? (
          <div className="border-border bg-surface rounded-2xl border p-6">
            <p className="text-muted text-sm">{messages.subjects.noUnits}</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subjectUnits.map((unit) => (
              <Link
                className="border-border bg-surface hover:border-accent flex items-center justify-between gap-3 rounded-2xl border p-4 transition-colors"
                href={`/${locale}/${activeSubject}/units/${unit.slug}`}
                key={unit.id}
              >
                <div className="min-w-0">
                  {unit.code ? (
                    <p className="text-accent text-xs font-bold uppercase">
                      {unit.code}
                    </p>
                  ) : null}
                  <p className="text-foreground truncate text-sm font-semibold">
                    {unit.title}
                  </p>
                </div>
                <span className="bg-surface-raised text-muted inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums">
                  <BookOpen aria-hidden="true" size={12} />
                  {unit.questionCount}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
