import type { Locale } from "@/lib/i18n/config";
import type { PaperSummary } from "@/lib/question-bank/types";
import type { getMessages } from "@/lib/i18n/messages";
import { PaperCard } from "./paper-card";

type Messages = ReturnType<typeof getMessages>;

type PaperDirectoryProps = {
  locale: Locale;
  papers: PaperSummary[];
  messages: Messages;
};

export function PaperDirectory({
  locale,
  papers,
  messages,
}: PaperDirectoryProps) {
  const years = [...new Set(papers.map((paper) => paper.examYear))].sort(
    (first, second) => second - first,
  );

  if (!years.length) {
    return null;
  }

  return (
    <div className="space-y-8">
      <nav aria-label={messages.subjects.availableYears}>
        <ul className="flex flex-wrap gap-2">
          {years.map((year) => (
            <li key={year}>
              <a
                className="border-border bg-surface text-foreground hover:border-accent/40 hover:bg-accent-soft focus-visible:outline-accent inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                href={`#year-${year}`}
              >
                {year}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {years.map((year) => (
        <section
          aria-labelledby={`year-${year}`}
          className="scroll-mt-24"
          key={year}
        >
          <h3
            className="text-foreground mb-3 text-lg font-semibold tracking-tight"
            id={`year-${year}`}
          >
            {year}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {papers
              .filter((paper) => paper.examYear === year)
              .map((paper) => (
                <PaperCard
                  key={paper.id}
                  locale={locale}
                  messages={messages}
                  paper={paper}
                />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
