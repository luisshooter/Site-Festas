import { redirect } from "next/navigation";

/**
 * O dashboard "de verdade" mora em `app/admin/page.tsx` (raiz de `/admin` —
 * é o que o login redireciona pra, e o item "Dashboard" da sidebar aponta
 * pra lá). Esta rota existe só como alias, conforme pedido no escopo
 * ("escolha uma e redirecione a outra").
 */
export default function AdminDashboardAliasPage() {
  redirect("/admin");
}
