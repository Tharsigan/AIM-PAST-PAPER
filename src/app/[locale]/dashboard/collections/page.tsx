import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { StudentCollectionManager } from "@/components/student/student-collection-manager";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { requireStudent } from "@/lib/student/auth";
import { getStudentCollectionQuestions } from "@/lib/student/data";

export default async function StudentCollectionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam)) notFound();
  await requireStudent(localeParam);
  const data = await getStudentCollectionQuestions(localeParam);
  if (!data) return null;
  const messages = getMessages(localeParam);

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <h1 className="text-foreground text-3xl font-semibold tracking-tight">
          {messages.student.collections}
        </h1>
        <p className="text-muted mt-2 text-sm leading-6">
          {messages.student.addToCollection}
        </p>
        <StudentCollectionManager
          initialCollections={data.collections}
          messages={messages}
        />
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
