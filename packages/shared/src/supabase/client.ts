import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "../types/database";

/**
 * Client browser-side (usa `NEXT_PUBLIC_SUPABASE_URL` /
 * `NEXT_PUBLIC_SUPABASE_ANON_KEY`, respeita RLS). Para uso pelo Agente 4 na
 * tela de login do admin (`/admin/login`) e em outros Client Components que
 * precisem falar com o Supabase Auth diretamente do browser.
 */
export function createBrowserSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase browser client mal configurado: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  return createBrowserClient<Database>(url, anonKey);
}
