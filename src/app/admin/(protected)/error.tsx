"use client";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="border-border bg-surface mx-auto max-w-xl rounded-2xl border p-6">
      <h1 className="text-xl font-semibold">
        Administrator data could not be loaded
      </h1>
      <p className="text-muted mt-2 text-sm leading-6">
        The request failed. Retry, and contact the project administrator if the
        problem persists.
      </p>
      <button
        className="bg-accent mt-5 min-h-10 rounded-xl px-4 text-sm font-semibold text-white"
        onClick={reset}
        type="button"
      >
        Retry
      </button>
    </section>
  );
}
