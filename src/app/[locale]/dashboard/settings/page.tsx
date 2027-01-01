import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { StudentProfileForm } from "@/components/student/student-profile-form";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { requireStudent } from "@/lib/student/auth";
import { getStudentDashboardData } from "@/lib/student/data";

export default async function StudentSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam)) notFound();
  await requireStudent(localeParam);
  const data = await getStudentDashboardData(localeParam);
  if (!data) return null;
  const messages = getMessages(localeParam);

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <h1 className="text-foreground text-3xl font-semibold tracking-tight">
          {messages.student.profileSettings}
        </h1>
        <p className="text-muted mt-2 text-sm">{data.email}</p>
        <StudentProfileForm
          displayName={data.profile?.display_name ?? ""}
          messages={messages}
          preferredLocale={data.profile?.preferred_locale ?? localeParam}
          preferredSubjectId={data.profile?.preferred_subject_id ?? null}
          subjects={data.subjects.map(({ id, name }) => ({ id, name }))}
        />
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
