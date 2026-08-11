import { createRequestClient } from "../supabase/server";

export type AdminSession = {
  userId: string;
  email: string;
};

/**
 * Checa se um e-mail está na allowlist `ADMIN_ALLOWED_EMAILS` (lista separada
 * por vírgula). Comparação case-insensitive e com trim.
 *
 * DECISÃO: se `ADMIN_ALLOWED_EMAILS` não estiver configurada (vazia/ausente),
 * a checagem falha fechada — ninguém é considerado admin. O `.env.example`
 * deixava essa decisão a critério do agente de Backend ("pode ser desativada
 * ou feita de outra forma"); optou-se por fail-closed por segurança, já que
 * o painel /admin dá acesso a dados de pagamento e ao check-in de ingressos.
 */
export function isAllowedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;

  const allowed = (process.env.ADMIN_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (allowed.length === 0) return false;

  return allowed.includes(email.trim().toLowerCase());
}

/**
 * Lê a sessão do Supabase Auth do usuário atual (via cookies da requisição,
 * client com RLS — não o service role) e confere se o e-mail está na
 * allowlist de admins. Retorna a sessão resumida ou `null`.
 *
 * Usado por: `proxy.ts` (indiretamente, via `isAllowedAdminEmail` + o próprio
 * refresh de sessão de `lib/supabase/middleware.ts`) e pelas páginas/rotas do
 * Agente 4 sob `/admin/**`, além de `app/api/tickets/verify/route.ts` neste
 * agente.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  const supabase = await createRequestClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) return null;
  if (!isAllowedAdminEmail(user.email)) return null;

  return { userId: user.id, email: user.email };
}
