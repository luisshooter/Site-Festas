import { createBrowserSupabaseClient } from "@sitefestas/shared/supabase/client";
import type { Event, TicketType } from "@sitefestas/shared/types/database";

export interface LandingData {
  event: Event | null;
  ticketTypes: TicketType[];
}

/**
 * Busca o evento publicado (mais próximo pela data) e seus lotes, direto do
 * Server Component (`app/page.tsx`), para a landing carregar já renderizada
 * via SSR. Usa `createBrowserSupabaseClient()` (client `anon`, respeita RLS)
 * conforme o contrato do Backend — funciona em Server Components porque não
 * toca em cookies/localStorage para esta consulta simples de leitura.
 *
 * Nunca lança: se as env vars do Supabase não estiverem configuradas, ou a
 * consulta falhar por qualquer motivo, degrada para "nenhum evento
 * publicado" em vez de derrubar a página inteira.
 */
export async function getLandingData(): Promise<LandingData> {
  try {
    const supabase = createBrowserSupabaseClient();

    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("*")
      .eq("status", "published")
      .order("event_date", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (eventError || !event) {
      return { event: null, ticketTypes: [] };
    }

    const { data: ticketTypes, error: ticketTypesError } = await supabase
      .from("ticket_types")
      .select("*")
      .eq("event_id", event.id)
      .order("sort_order", { ascending: true });

    if (ticketTypesError) {
      return { event, ticketTypes: [] };
    }

    return { event, ticketTypes: ticketTypes ?? [] };
  } catch (err) {
    console.error("getLandingData: falha ao buscar evento/lotes publicados", err);
    return { event: null, ticketTypes: [] };
  }
}
