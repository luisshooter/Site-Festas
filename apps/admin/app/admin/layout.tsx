import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getAdminSession } from "@sitefestas/shared/auth/getAdminSession";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "Painel Admin — Site Festas",
};

// Força TODA a árvore sob `/admin/**` a ser renderizada por requisição, nunca
// estática. Necessário porque `getAdminSession()` (chamado abaixo) só chega
// a acionar a API dinâmica `cookies()` depois de validar as env vars do
// Supabase — sem essa diretiva explícita, um build local sem credenciais
// reais (que cai no catch abaixo antes de tocar `cookies()`) faria o Next
// concluir, erradamente, que rotas sem busca de dados própria (ex:
// `/admin/checkin`, `/admin/login`) podem ser pré-renderizadas estáticas — o
// que congelaria pra sempre o resultado do fallback "sem sessão" (sem a
// sidebar do `AdminShell`) no HTML de build, mesmo em produção com um
// usuário autenticado.
export const dynamic = "force-dynamic";

/**
 * Layout raiz de tudo sob `/admin/**` (login incluso — Next.js aplica
 * layouts a todas as rotas aninhadas por padrão).
 *
 * `proxy.ts` já bloqueia qualquer rota `/admin/**` sem sessão válida,
 * EXCETO `/admin/login` (que precisa ficar acessível pra o login acontecer).
 * Isso significa que, quando este layout renderiza sem sessão, só pode ser
 * a página de login — então em vez de redirecionar de novo (o que criaria
 * risco de loop e duplicaria a lógica que já vive em `proxy.ts`), só
 * decidimos: com sessão, envolve `children` na casca do painel (sidebar +
 * topbar); sem sessão, renderiza `children` "pelado" (a própria tela de
 * login, sem nav de um usuário que ainda não está logado).
 *
 * `getAdminSession()` é chamado aqui como defesa em profundidade (pedido
 * explícito do escopo), além de fornecer o e-mail exibido na sidebar.
 *
 * `getAdminSession()` (Backend, `lib/auth/getAdminSession.ts`) lança se as
 * env vars do Supabase não estiverem configuradas — cenário normal ao
 * rodar `npm run build` localmente sem um projeto Supabase real conectado.
 * O try/catch abaixo degrada isso pra "sem sessão" em vez de derrubar o
 * build, mesmo padrão de try/catch usado pelo Frontend Público em
 * `getLandingData`. Em produção (com as env vars configuradas), o caminho
 * normal (sem erro) é o único que realmente roda.
 */
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  let session: Awaited<ReturnType<typeof getAdminSession>> = null;
  try {
    session = await getAdminSession();
  } catch (err) {
    console.error("AdminLayout: falha ao obter sessão do admin", err);
  }

  if (!session) {
    return <>{children}</>;
  }

  return <AdminShell email={session.email}>{children}</AdminShell>;
}
