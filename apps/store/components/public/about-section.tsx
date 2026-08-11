import { Reveal } from "@/components/public/reveal";
import { formatEventDate } from "@/components/public/format";
import type { Event } from "@sitefestas/shared/types/database";

export function AboutSection({ event }: { event: Event }) {
  return (
    <section
      id="sobre"
      className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-6 py-24 text-center"
    >
      <Reveal>
        <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase">
          Sobre o evento
        </p>
      </Reveal>
      <Reveal delay={0.08}>
        <h2 className="font-display text-3xl font-black text-foreground uppercase sm:text-4xl">
          {event.name}
        </h2>
      </Reveal>
      <Reveal delay={0.16}>
        <p className="text-base leading-relaxed text-balance text-muted-foreground sm:text-lg">
          Prepare-se para {event.name}
          {event.location ? (
            <>
              {" "}
              em <span className="text-foreground">{event.location}</span>
            </>
          ) : null}
          {event.event_date ? (
            <>
              , no dia{" "}
              <span className="text-foreground">
                {formatEventDate(event.event_date)}
              </span>
            </>
          ) : null}
          . Ingressos limitados, confirmação instantânea via Pix e ingresso
          digital direto no seu e-mail — sem fila, sem complicação.
        </p>
      </Reveal>
    </section>
  );
}
