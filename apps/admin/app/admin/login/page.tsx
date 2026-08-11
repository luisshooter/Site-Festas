import { redirect } from "next/navigation";
import { getAdminSession } from "@sitefestas/shared/auth/getAdminSession";
import { LoginForm } from "@/components/admin/login-form";

/**
 * Server Component só pra checar sessão antes de mostrar o form. Sem isso,
 * um admin já logado que navegasse (ou tivesse cookie antigo) pra
 * `/admin/login` via a tela de login renderizada DENTRO da sidebar do
 * `AdminShell` (o layout pai só decide "com/sem shell" pela sessão, não pela
 * rota — `/admin/login` fica de fora do guard do `proxy.ts` de propósito,
 * então é a única rota que pode ser visitada tanto logado quanto deslogado).
 */
export default async function AdminLoginPage() {
  let session: Awaited<ReturnType<typeof getAdminSession>> = null;
  try {
    session = await getAdminSession();
  } catch (err) {
    console.error("AdminLoginPage: falha ao obter sessão do admin", err);
  }

  if (session) {
    redirect("/admin");
  }

  return <LoginForm />;
}
