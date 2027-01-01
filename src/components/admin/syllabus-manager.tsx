"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Locale } from "@/lib/i18n/config";

type SubjectChoice = {
  id: string;
  slug: string;
  translations: Partial<Record<Locale, string>>;
};
type VersionChoice = {
  id: string;
  subject_id: string;
  version_label: string;
  is_active: boolean;
  subject: SubjectChoice | null;
};
type UnitChoice = {
  id: string;
  syllabus_version_id: string;
  parent_unit_id: string | null;
  slug: string;
  unit_code: string | null;
  sort_order: number;
  is_published: boolean;
  version: VersionChoice | null;
  translations: {
    en: { title: string; description: string } | null;
    ta: { title: string; description: string } | null;
  };
};

const fieldClass =
  "min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm";

async function submitJson(
  url: string,
  method: "POST" | "PATCH",
  payload: unknown,
) {
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = (await response.json()) as {
    error?: string;
    issues?: Array<{ path: string; message: string }>;
  };
  if (!response.ok) {
    throw new Error(
      result.issues
        ?.map((issue) => `${issue.path}: ${issue.message}`)
        .join(" ") ||
        result.error ||
        "Could not save this syllabus item.",
    );
  }
}

function VersionForm({
  subjects,
  version,
}: {
  subjects: SubjectChoice[];
  version?: VersionChoice;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const data = new FormData(event.currentTarget);
    try {
      await submitJson(
        version
          ? `/api/admin/syllabus/versions/${version.id}`
          : "/api/admin/syllabus/versions",
        version ? "PATCH" : "POST",
        {
          subjectId: String(data.get("subjectId") ?? ""),
          versionLabel: String(data.get("versionLabel") ?? ""),
          isActive: data.get("isActive") === "on",
        },
      );
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save syllabus version.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="border-border grid gap-3 rounded-xl border p-4 sm:grid-cols-[1fr_1.2fr_auto_auto]"
      onSubmit={submit}
    >
      <label className="space-y-1 text-xs font-semibold">
        Subject
        <select
          className={fieldClass}
          defaultValue={version?.subject_id ?? ""}
          name="subjectId"
          required
        >
          <option disabled value="">
            Select
          </option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.translations.en ?? subject.slug}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-xs font-semibold">
        Version label
        <input
          className={fieldClass}
          defaultValue={version?.version_label ?? ""}
          maxLength={120}
          name="versionLabel"
          required
        />
      </label>
      <label className="flex items-center gap-2 self-end pb-2 text-xs">
        <input
          defaultChecked={version?.is_active ?? false}
          name="isActive"
          type="checkbox"
        />{" "}
        Active
      </label>
      <button
        className="bg-accent min-h-10 self-end rounded-xl px-3 text-sm font-semibold text-white disabled:opacity-60"
        disabled={busy}
        type="submit"
      >
        {busy ? "Saving…" : version ? "Update" : "Add version"}
      </button>
      {message && (
        <p
          className="text-sm text-red-700 sm:col-span-4 dark:text-red-300"
          role="alert"
        >
          {message}
        </p>
      )}
    </form>
  );
}

function UnitForm({
  versions,
  units,
  unit,
}: {
  versions: VersionChoice[];
  units: UnitChoice[];
  unit?: UnitChoice;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const defaultVersionId = unit?.syllabus_version_id ?? versions[0]?.id ?? "";
  const [selectedVersionId, setSelectedVersionId] = useState(defaultVersionId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const data = new FormData(event.currentTarget);
    const versionId = String(data.get("syllabusVersionId") ?? "");
    const enTitle = String(data.get("enTitle") ?? "").trim();
    const taTitle = String(data.get("taTitle") ?? "").trim();
    const translations = {
      ...(enTitle
        ? {
            en: {
              title: enTitle,
              description: String(data.get("enDescription") ?? ""),
            },
          }
        : {}),
      ...(taTitle
        ? {
            ta: {
              title: taTitle,
              description: String(data.get("taDescription") ?? ""),
            },
          }
        : {}),
    };
    try {
      await submitJson(
        unit
          ? `/api/admin/syllabus/units/${unit.id}`
          : "/api/admin/syllabus/units",
        unit ? "PATCH" : "POST",
        {
          syllabusVersionId: versionId,
          parentUnitId: String(data.get("parentUnitId") ?? "") || null,
          slug: String(data.get("slug") ?? "").trim(),
          unitCode: String(data.get("unitCode") ?? "").trim() || null,
          sortOrder: Number(data.get("sortOrder")),
          isPublished: data.get("isPublished") === "on",
          translations,
        },
      );
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save syllabus unit.",
      );
    } finally {
      setBusy(false);
    }
  }

  const versionUnits = units.filter(
    (candidate) =>
      candidate.syllabus_version_id === selectedVersionId &&
      candidate.id !== unit?.id,
  );
  return (
    <form
      className="border-border grid gap-4 rounded-xl border p-4 sm:grid-cols-2"
      onSubmit={submit}
    >
      <label className="space-y-1 text-xs font-semibold sm:col-span-2">
        Syllabus version
        <select
          className={fieldClass}
          name="syllabusVersionId"
          onChange={(event) => setSelectedVersionId(event.currentTarget.value)}
          required
          value={selectedVersionId}
        >
          <option disabled value="">
            Create a syllabus version first
          </option>
          {versions.map((version) => (
            <option key={version.id} value={version.id}>
              {version.subject?.translations.en ?? "Subject"} ·{" "}
              {version.version_label}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-xs font-semibold">
        Unit slug
        <input
          className={fieldClass}
          defaultValue={unit?.slug ?? ""}
          name="slug"
          pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          required
        />
      </label>
      <label className="space-y-1 text-xs font-semibold">
        Unit code
        <input
          className={fieldClass}
          defaultValue={unit?.unit_code ?? ""}
          maxLength={64}
          name="unitCode"
        />
      </label>
      <label className="space-y-1 text-xs font-semibold">
        Parent unit
        <select
          className={fieldClass}
          defaultValue={unit?.parent_unit_id ?? ""}
          name="parentUnitId"
        >
          <option value="">Top-level unit</option>
          {versionUnits.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.translations.en?.title ??
                candidate.translations.ta?.title ??
                candidate.slug}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-xs font-semibold">
        Sort order
        <input
          className={fieldClass}
          defaultValue={unit?.sort_order ?? 0}
          min={0}
          name="sortOrder"
          type="number"
        />
      </label>
      <label className="space-y-1 text-xs font-semibold">
        English title
        <input
          className={fieldClass}
          defaultValue={unit?.translations.en?.title ?? ""}
          maxLength={240}
          name="enTitle"
        />
      </label>
      <label className="space-y-1 text-xs font-semibold">
        Tamil title
        <input
          className={fieldClass}
          defaultValue={unit?.translations.ta?.title ?? ""}
          maxLength={240}
          name="taTitle"
        />
      </label>
      <label className="space-y-1 text-xs font-semibold">
        English description
        <textarea
          className={`${fieldClass} min-h-20 py-2`}
          defaultValue={unit?.translations.en?.description ?? ""}
          maxLength={5000}
          name="enDescription"
        />
      </label>
      <label className="space-y-1 text-xs font-semibold">
        Tamil description
        <textarea
          className={`${fieldClass} min-h-20 py-2`}
          defaultValue={unit?.translations.ta?.description ?? ""}
          maxLength={5000}
          name="taDescription"
        />
      </label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          defaultChecked={unit?.is_published ?? false}
          name="isPublished"
          type="checkbox"
        />{" "}
        Publicly visible
      </label>
      <button
        className="bg-accent min-h-10 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60 sm:justify-self-start"
        disabled={busy || versions.length === 0}
        type="submit"
      >
        {busy ? "Saving…" : unit ? "Save unit" : "Add unit"}
      </button>
      {message && (
        <p
          className="text-sm text-red-700 sm:col-span-2 dark:text-red-300"
          role="alert"
        >
          {message}
        </p>
      )}
    </form>
  );
}

export function SyllabusManager({
  subjects,
  versions,
  units,
}: {
  subjects: SubjectChoice[];
  versions: VersionChoice[];
  units: UnitChoice[];
}) {
  return (
    <div className="space-y-8">
      <section className="border-border bg-surface space-y-4 rounded-2xl border p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-semibold">Syllabus versions</h2>
          <p className="text-muted mt-1 text-sm leading-6">
            Only enter syllabus details from a verified official or otherwise
            authorised source.
          </p>
        </div>
        <VersionForm subjects={subjects} />
        {versions.map((version) => (
          <VersionForm key={version.id} subjects={subjects} version={version} />
        ))}
      </section>
      <section className="border-border bg-surface space-y-4 rounded-2xl border p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-semibold">
            Hierarchical units and topics
          </h2>
          <p className="text-muted mt-1 text-sm">
            Add optional English and Tamil titles; untranslated units remain
            visible to administrators for completion.
          </p>
        </div>
        <UnitForm units={units} versions={versions} />
        {units.map((unit) => (
          <details
            className="border-border rounded-xl border p-4"
            key={unit.id}
          >
            <summary className="cursor-pointer font-semibold">
              {unit.translations.en?.title ??
                unit.translations.ta?.title ??
                unit.slug}
              <span className="text-muted ml-2 text-xs font-normal capitalize">
                {unit.is_published ? "public" : "draft"}
              </span>
            </summary>
            <div className="mt-4">
              <UnitForm unit={unit} units={units} versions={versions} />
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
