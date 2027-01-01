import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SimulationWorkbench } from "@/components/simulations/simulation-workbench";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";

export default async function SimulationsPage({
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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <header className="space-y-2">
          <h1 className="text-foreground text-3xl font-semibold tracking-tight">
            {messages.simulations.title}
          </h1>
          <p className="text-muted max-w-3xl text-sm leading-6">
            {messages.simulations.description}
          </p>
        </header>
        <SimulationWorkbench locale={localeParam} messages={messages} />
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
