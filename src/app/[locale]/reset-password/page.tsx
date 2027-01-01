import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { StudentAuthForm } from "@/components/student/student-auth-form";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { getSupabaseEnv } from "@/lib/supabase/env";

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam)) notFound();
  const messages = getMessages(localeParam);

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-lg flex-1 px-5 py-10 sm:px-8 sm:py-16">
        <section className="border-border bg-surface shadow-card rounded-3xl border p-6 sm:p-9">
          <h1 className="text-foreground text-2xl font-semibold tracking-tight">
            {messages.student.updatePassword}
          </h1>
          <StudentAuthForm
            configured={Boolean(getSupabaseEnv())}
            locale={localeParam}
            messages={messages}
            mode="reset"
          />
          <Link
            className="text-muted mt-5 inline-block text-sm underline"
            href={`/${localeParam}/login`}
          >
            {messages.student.signIn}
          </Link>
        </section>
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
