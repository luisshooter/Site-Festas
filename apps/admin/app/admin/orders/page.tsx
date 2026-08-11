import Link from "next/link";
import { Download, Search } from "lucide-react";
import { getCurrentEvent, getOrders } from "@/components/admin/queries";
import { formatCents, formatDateTime } from "@/components/admin/format";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { ResendEmailButton } from "@/components/admin/resend-email-button";
import { resendTicketEmailAction } from "@/app/admin/orders/actions";
import { buttonVariants } from "@/components/ui/button";
import { inputClass } from "@/components/admin/event-settings-form";
import type { OrderStatus } from "@sitefestas/shared/types/database";

export const dynamic = "force-dynamic";

const STATUS_OPTIONS: { value: OrderStatus | "all"; label: string }[] = [
  { value: "all", label: "Todos os status" },
  { value: "pending", label: "Pendente" },
  { value: "paid", label: "Pago" },
  { value: "expired", label: "Expirado" },
  { value: "cancelled", label: "Cancelado" },
];

export default async function AdminOrdersPage({
  searchParams,
}: PageProps<"/admin/orders">) {
  const params = await searchParams;
  const status = (Array.isArray(params.status) ? params.status[0] : params.status) as
    | OrderStatus
    | "all"
    | undefined;
  const q = Array.isArray(params.q) ? params.q[0] : params.q;

  const event = await getCurrentEvent();

  if (!event) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border py-24 text-center">
        <h1 className="font-display text-2xl font-black text-foreground uppercase">
          Nenhum evento configurado
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Configure o evento antes de acompanhar pedidos.
        </p>
      </div>
    );
  }

  const orders = await getOrders(event.id, { status: status ?? "all", search: q });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase">Pedidos</p>
          <h1 className="font-display text-2xl font-black text-foreground uppercase sm:text-3xl">
            {event.name}
          </h1>
        </div>
        <Link
          href="/admin/orders/export"
          className={buttonVariants({ variant: "outline" })}
        >
          <Download /> Exportar CSV (convidados pagos)
        </Link>
      </div>

      {/* Filtros: uma linha só, form GET (funciona sem JS, cada mudança é
          uma navegação normal) — todo o conteúdo abaixo é escopado por ele. */}
      <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-1 min-w-48 flex-col gap-1.5">
          <label htmlFor="q" className="text-xs font-medium text-muted-foreground">
            Buscar por nome, e-mail ou CPF
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="q"
              name="q"
              type="text"
              defaultValue={q ?? ""}
              placeholder="Buscar..."
              className={`${inputClass} pl-9`}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className="text-xs font-medium text-muted-foreground">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={status ?? "all"}
            className={inputClass}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          Filtrar
        </button>
        {status || q ? (
          <Link href="/admin/orders" className={buttonVariants({ variant: "ghost" })}>
            Limpar
          </Link>
        ) : null}
      </form>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground uppercase">
              <th className="px-4 py-3 font-medium">Comprador</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Criado em</th>
              <th className="px-4 py-3 font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                  Nenhum pedido encontrado.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {order.buyer_name}
                    </Link>
                    <p className="text-xs text-muted-foreground">{order.buyer_email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <OrderStatusBadge status={order.status} />
                  </td>
                  <td className="px-4 py-3 tabular-nums text-foreground">
                    {formatCents(order.total_cents)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatDateTime(order.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    {order.status === "paid" ? (
                      <ResendEmailButton orderId={order.id} action={resendTicketEmailAction} />
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
