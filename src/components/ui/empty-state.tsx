import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
};

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="border-border bg-surface/70 rounded-2xl border border-dashed px-5 py-7 sm:px-7">
      <h3 className="text-foreground font-semibold">{title}</h3>
      {description ? (
        <p className="text-muted mt-2 max-w-2xl text-sm leading-6">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
