import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { StudentAuthForm } from "@/components/student/student-auth-form";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { getSupabaseEnv } from "@/lib/supabase/env";

export default async function StudentLoginPage({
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
            {messages.student.signIn}
          </h1>
          <p className="text-muted mt-2 text-sm leading-6">
            {messages.student.overview}
          </p>
          <StudentAuthForm
            configured={Boolean(getSupabaseEnv())}
            locale={localeParam}
            messages={messages}
            mode="login"
          />
          <Link
            className="text-muted mt-6 inline-block text-xs underline"
            href="/admin/login"
          >
            Administrator sign in
          </Link>
        </section>
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
