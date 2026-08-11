import { Reveal } from "@/components/public/reveal";
import { LoteCard } from "@/components/public/lote-card";
import type { TicketType } from "@sitefestas/shared/types/database";

interface LotesSectionProps {
  eventId: string;
  eventName: string;
  ticketTypes: TicketType[];
}

export function LotesSection({
  eventId,
  eventName,
  ticketTypes,
}: LotesSectionProps) {
  return (
    <section
      id="lotes"
      className="mx-auto flex w-full max-w-6xl scroll-mt-6 flex-col items-center gap-10 px-6 py-24"
    >
      <Reveal className="flex flex-col items-center gap-2 text-center">
        <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase">
          Ingressos
        </p>
        <h2 className="font-display text-3xl font-black text-foreground uppercase sm:text-4xl">
          Escolha seu lote
        </h2>
      </Reveal>

      {ticketTypes.length === 0 ? (
        <p className="text-center text-muted-foreground">
          Nenhum lote disponível no momento. Volte em breve.
        </p>
      ) : (
        <div className="flex w-full flex-wrap items-start justify-center gap-6">
          {ticketTypes.map((ticketType, index) => (
            <Reveal key={ticketType.id} delay={Math.min(index * 0.08, 0.32)}>
              <LoteCard
                eventId={eventId}
                eventName={eventName}
                ticketType={ticketType}
              />
            </Reveal>
          ))}
        </div>
      )}
    </section>
  );
}
