import { buttonVariants } from "@/components/ui/button";
import { formatEventDate } from "@/components/public/format";
import { cn } from "@/lib/utils";
import type { Event } from "@sitefestas/shared/types/database";

export function Hero({ event }: { event: Event }) {
  return (
    <section className="flex min-h-[100svh] w-full flex-col items-center justify-center px-6 text-center">
      {/* O fundo (Thunderstrike) agora é fixo em nível de página
          (components/public/site-background.tsx) e cobre o site inteiro,
          não só o hero — aqui só o conteúdo em texto. */}
      <div className="flex flex-col items-center gap-6 py-24">
        {event.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL externa (Supabase Storage), domínio não conhecido em build-time
          <img
            src={event.logo_url}
            alt={event.name}
            className="h-16 w-auto object-contain drop-shadow-[0_0_20px_rgba(245,114,25,0.35)] sm:h-20"
          />
        ) : null}

        <h1 className="font-display max-w-4xl text-4xl leading-[0.95] font-black tracking-tight text-balance text-foreground uppercase sm:text-6xl md:text-7xl">
          {event.name}
        </h1>

        {event.event_date || event.location ? (
          <div className="flex flex-col items-center gap-1 text-sm font-medium text-foreground/85 sm:text-base">
            {event.event_date ? <span>{formatEventDate(event.event_date)}</span> : null}
            {event.location ? <span>{event.location}</span> : null}
          </div>
        ) : null}

        <a
          href="#lotes"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-4 h-12 px-8 font-display text-base tracking-wide uppercase shadow-[0_0_30px_rgba(245,114,25,0.35)]"
          )}
        >
          Comprar ingresso
        </a>
      </div>
    </section>
  );
}
