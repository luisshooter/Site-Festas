import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@sitefestas/shared/supabase/middleware";
import { isAllowedAdminEmail } from "@sitefestas/shared/auth/getAdminSession";

/**
 * Guarda de autenticação das rotas `/admin/**` (exceto `/admin/login`).
 *
 * NOTA para os outros agentes: no Next.js 16 o arquivo `middleware.ts` foi
 * renomeado para `proxy.ts` (a função exportada também virou `proxy`) — o
 * `middleware.ts` antigo ainda funciona, mas gera um aviso de depreciação no
 * build (ver `node_modules/next/dist/docs/.../proxy.md`, seção "Migration to
 * Proxy"). O `AGENTS.md` do projeto pede explicitamente para heed
 * deprecation notices, então este arquivo já nasce como `proxy.ts` em vez do
 * `middleware.ts` citado no escopo original — o contrato de pastas
 * (`docs/ARCHITECTURE.md`) e o comportamento (proteger `/admin/**`) são os
 * mesmos, só o nome do arquivo/export mudou.
 *
 * Sem sessão válida OU e-mail fora de `ADMIN_ALLOWED_EMAILS` → redirect para
 * `/admin/login`. Não roda em rotas públicas nem em `/api/webhooks/**`
 * (fora do matcher abaixo) — o webhook do Mercado Pago não tem sessão de
 * usuário, é autenticado validando o pagamento direto na API do MP.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const { supabaseResponse, user } = await updateSession(request);

  // /admin/login precisa ficar acessível sem sessão (é onde o login acontece).
  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    return supabaseResponse;
  }

  if (!user || !isAllowedAdminEmail(user.email)) {
    const loginUrl = new URL("/admin/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: ["/admin/:path*"],
};
