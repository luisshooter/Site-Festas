import type { Metadata } from "next";
import { cache } from "react";
import { getLandingData } from "@/components/public/queries";
import { SiteBackground } from "@/components/public/site-background";
import { Hero } from "@/components/public/hero";
import { AboutSection } from "@/components/public/about-section";
import { LotesSection } from "@/components/public/lotes-section";
import { FaqSection } from "@/components/public/faq-section";
import { Footer } from "@/components/public/footer";

// A landing depende de estoque/lotes atualizados (e do único evento
// publicado no momento), então é sempre renderizada no servidor por
// requisição — nunca deve ficar presa numa versão estática antiga.
export const dynamic = "force-dynamic";

// `cache()` do React deduplica a busca entre `generateMetadata` e o corpo da
// página dentro da mesma requisição, então só roda uma query real.
const getCachedLandingData = cache(getLandingData);

export async function generateMetadata(): Promise<Metadata> {
  const { event } = await getCachedLandingData();
  if (!event) return {};

  return {
    title: `${event.name} — Ingressos via Pix`,
    description: `Garanta seu ingresso para ${event.name}${
      event.location ? ` em ${event.location}` : ""
    }. Pagamento via Pix, confirmação na hora.`,
  };
}

export default async function Home() {
  const { event, ticketTypes } = await getCachedLandingData();

  if (!event) {
    return (
      <>
        <SiteBackground />
        <div className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-6 text-center">
          <div className="flex flex-col items-center gap-3">
            <h1 className="font-display text-2xl font-black text-foreground uppercase sm:text-3xl">
              Nenhum evento em cartaz no momento
            </h1>
            <p className="max-w-md text-sm text-muted-foreground">
              Volte em breve — as vendas de ingresso abrem por aqui assim que
              um evento for publicado.
            </p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <SiteBackground />
      <div className="relative z-10">
        <Hero event={event} />
        <AboutSection event={event} />
        <LotesSection
          eventId={event.id}
          eventName={event.name}
          ticketTypes={ticketTypes}
        />
        <FaqSection />
        <Footer event={event} />
      </div>
    </>
  );
}
