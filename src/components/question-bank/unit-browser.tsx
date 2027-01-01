import Link from "next/link";
import { ArrowUpRight, BookOpenText } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatMessage } from "@/lib/i18n/format";
import type { SyllabusUnit } from "@/lib/question-bank/types";
import type { SubjectSlug } from "@/lib/catalog/subjects";
import type { getMessages } from "@/lib/i18n/messages";

type Messages = ReturnType<typeof getMessages>;

type UnitBrowserProps = {
  locale: Locale;
  subjectSlug: SubjectSlug;
  units: SyllabusUnit[];
  messages: Messages;
  limit?: number;
};

export function UnitBrowser({
  locale,
  subjectSlug,
  units,
  messages,
  limit,
}: UnitBrowserProps) {
  const visibleUnits = limit ? units.slice(0, limit) : units;
  const visibleUnitIds = new Set(visibleUnits.map((unit) => unit.id));
  const parents = visibleUnits.filter(
    (unit) => !unit.parentUnitId || !visibleUnitIds.has(unit.parentUnitId),
  );
  const childrenByParentId = new Map<string, SyllabusUnit[]>();

  visibleUnits.forEach((unit) => {
    if (unit.parentUnitId) {
      const children = childrenByParentId.get(unit.parentUnitId) ?? [];
      children.push(unit);
      childrenByParentId.set(unit.parentUnitId, children);
    }
  });

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {parents.map((unit) => {
        return (
          <li key={unit.id}>
            <UnitBranch
              childrenByParentId={childrenByParentId}
              depth={0}
              locale={locale}
              messages={messages}
              subjectSlug={subjectSlug}
              unit={unit}
            />
          </li>
        );
      })}
    </ul>
  );
}

function UnitBranch({
  locale,
  subjectSlug,
  unit,
  messages,
  depth,
  childrenByParentId,
}: {
  locale: Locale;
  subjectSlug: SubjectSlug;
  unit: SyllabusUnit;
  messages: Messages;
  depth: number;
  childrenByParentId: Map<string, SyllabusUnit[]>;
}) {
  const children = childrenByParentId.get(unit.id) ?? [];

  return (
    <div
      className="space-y-2"
      style={{ marginInlineStart: Math.min(depth, 4) * 16 }}
    >
      <UnitLink
        locale={locale}
        messages={messages}
        subjectSlug={subjectSlug}
        unit={unit}
      />
      {children.length ? (
        <ul className="space-y-2">
          {children.map((child) => (
            <li key={child.id}>
              <UnitBranch
                childrenByParentId={childrenByParentId}
                depth={depth + 1}
                locale={locale}
                messages={messages}
                subjectSlug={subjectSlug}
                unit={child}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function UnitLink({
  locale,
  subjectSlug,
  unit,
  messages,
}: {
  locale: Locale;
  subjectSlug: SubjectSlug;
  unit: SyllabusUnit;
  messages: Messages;
}) {
  return (
    <Link
      className="group border-border bg-surface hover:border-accent/40 hover:bg-surface-raised focus-visible:outline-accent flex min-h-20 items-center gap-3 rounded-2xl border p-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
      href={`/${locale}/${subjectSlug}/units/${unit.slug}`}
    >
      <span className="bg-accent-soft text-accent flex size-9 shrink-0 items-center justify-center rounded-xl">
        <BookOpenText aria-hidden="true" size={18} />
      </span>
      <span className="min-w-0 flex-1">
        {unit.code ? (
          <span className="text-muted block text-xs font-semibold">
            {unit.code}
          </span>
        ) : null}
        <span className="text-foreground block font-semibold">
          {unit.title}
        </span>
        <span className="text-muted mt-1 block text-xs">
          {formatMessage(messages.subjects.questionCount, {
            count: unit.questionCount,
          })}
        </span>
      </span>
      <ArrowUpRight
        aria-hidden="true"
        className="text-muted shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        size={17}
      />
    </Link>
  );
}
