import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ExamHomeDashboard } from "@/components/question-bank/exam-home-dashboard";
import { getHomePublicData } from "@/lib/question-bank/public-data";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  const messages = getMessages(locale);
  const { subjects, papers, units } = await getHomePublicData(locale);

  return (
    <>
      <SiteHeader locale={locale} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
        <ExamHomeDashboard
          locale={locale}
          messages={messages}
          papers={papers}
          subjects={subjects}
          units={units}
        />
      </main>
      <SiteFooter locale={locale} messages={messages} />
    </>
  );
}
