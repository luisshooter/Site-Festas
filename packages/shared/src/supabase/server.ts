import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "../types/database";

/**
 * Client server-side com `SUPABASE_SERVICE_ROLE_KEY`.
 *
 * Ignora RLS por completo — use SOMENTE em Route Handlers / Server Actions
 * confiáveis (API routes deste projeto, webhook do Mercado Pago, etc), nunca
 * em código que possa ser influenciado diretamente por input não validado do
 * client sem antes checar autorização na aplicação.
 */
let serviceRoleClient: SupabaseClient<Database> | null = null;

export function createServiceRoleClient(): SupabaseClient<Database> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Supabase service role client mal configurado: defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  if (!serviceRoleClient) {
    serviceRoleClient = createClient<Database>(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }

  return serviceRoleClient;
}

/**
 * Client server-side vinculado à sessão do usuário atual (via cookies da
 * requisição), respeitando RLS. Usado para LER a sessão do Supabase Auth do
 * admin logado (ex: `lib/auth/getAdminSession.ts`), nunca para operações
 * privilegiadas — para isso use `createServiceRoleClient`.
 *
 * Só funciona em contexto de Server Component / Route Handler / Server
 * Action (onde `next/headers` `cookies()` está disponível). Para o
 * middleware/proxy da raiz, use `lib/supabase/middleware.ts` (que trabalha
 * diretamente com os cookies do `NextRequest`/`NextResponse`).
 */
export async function createRequestClient(): Promise<SupabaseClient<Database>> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase request client mal configurado: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Chamado a partir de um Server Component (não pode escrever
          // cookies). Tudo bem: o proxy da raiz (`proxy.ts`) já cuida do
          // refresh de sessão a cada requisição de `/admin/**`.
        }
      },
    },
  });
}
