import Link from "next/link";
import { Atom, FlaskConical, MoveUpRight, Sigma } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Subject } from "@/lib/catalog/subjects";

type SubjectCardProps = {
  locale: Locale;
  subject: Subject;
};

const icons = {
  physics: Atom,
  chemistry: FlaskConical,
  "combined-mathematics": Sigma,
  "pure-mathematics": Sigma,
  "applied-mathematics": Sigma,
} as const;

export function SubjectCard({ locale, subject }: SubjectCardProps) {
  const Icon = icons[subject.slug];

  return (
    <Link
      className="group border-border bg-surface shadow-card hover:border-accent/40 hover:shadow-card-hover focus-visible:outline-accent flex min-h-56 flex-col rounded-3xl border p-6 transition duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 sm:p-8"
      href={`/${locale}/${subject.slug}`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="bg-accent-soft text-accent flex size-12 items-center justify-center rounded-2xl">
          <Icon aria-hidden="true" size={23} strokeWidth={1.8} />
        </span>
        <MoveUpRight
          aria-hidden="true"
          className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          size={19}
        />
      </div>
      <div className="mt-7">
        <h3 className="text-foreground text-xl font-semibold tracking-tight sm:text-2xl">
          {subject.name}
        </h3>
        <p className="text-muted mt-2 max-w-md text-sm leading-6 sm:text-base">
          {subject.description}
        </p>
      </div>
    </Link>
  );
}
