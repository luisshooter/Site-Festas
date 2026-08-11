import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "../types/database";
import type { User } from "@supabase/supabase-js";

/**
 * Helper de refresh de sessão do Supabase Auth, chamado pelo `proxy.ts` da
 * raiz do projeto (NÃO confundir este arquivo com o `proxy.ts`/antigo
 * `middleware.ts` em si — este é só o helper de sessão).
 *
 * Segue o padrão oficial do `@supabase/ssr` para Next.js: cria uma
 * `NextResponse` "base", troca os cookies de sessão através do par
 * getAll/setAll, e retorna tanto a response (já com os cookies atualizados,
 * para o caller devolver ao browser) quanto o usuário autenticado (ou null).
 */
export async function updateSession(
  request: NextRequest
): Promise<{ supabaseResponse: NextResponse; user: User | null }> {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    // Sem Supabase configurado ainda (ex: build/dev sem .env.local preenchido).
    // Não derruba a aplicação — apenas trata como "sem sessão".
    return { supabaseResponse, user: null };
  }

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  // IMPORTANTE: sempre usar getUser() (valida o token contra o servidor do
  // Supabase Auth), nunca getSession() aqui — getSession() só lê o cookie
  // local e pode ser adulterado/expirado sem essa validação.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabaseResponse, user };
}
