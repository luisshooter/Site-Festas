import type { Event } from "@sitefestas/shared/types/database";

export function Footer({ event }: { event: Event }) {
  return (
    <footer className="mt-auto border-t border-border px-6 py-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-4 text-center">
        {event.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL externa (Supabase Storage), domínio não conhecido em build-time
          <img
            src={event.logo_url}
            alt={event.name}
            className="h-10 w-auto object-contain opacity-90"
          />
        ) : (
          <span className="font-display text-lg font-bold tracking-wide text-foreground uppercase">
            {event.name}
          </span>
        )}
        {event.location ? (
          <p className="text-sm text-muted-foreground">{event.location}</p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} {event.name}. Ingressos vendidos via
          Pix. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
}
