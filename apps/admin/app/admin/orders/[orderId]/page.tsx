import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getOrderDetail } from "@/components/admin/queries";
import { formatCents, formatDateTime } from "@/components/admin/format";
import { OrderStatusBadge, TicketStatusBadge } from "@/components/admin/status-badge";
import { PrintButton } from "@/components/admin/print-button";
import { generateTicketQrCodeDataUrl } from "@sitefestas/shared/qrcode/generate";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

/**
 * Detalhe do pedido + comprovante pronto pra reimpressão manual
 * (`PrintButton` aciona `window.print()`). `print:hidden` nos elementos de
 * navegação/admin (aqui e em `AdminShell`) some com a chrome do painel na
 * hora de imprimir, deixando só o conteúdo do ingresso — formato A4 padrão
 * via `@page` abaixo. Impressão térmica ESC/POS fica fora de escopo (ver
 * comentário em `components/admin/print-button.tsx`).
 */
export default async function AdminOrderDetailPage({
  params,
}: PageProps<"/admin/orders/[orderId]">) {
  const { orderId } = await params;
  const detail = await getOrderDetail(orderId);

  if (!detail) notFound();

  const { order, eventName, items, tickets } = detail;

  const ticketsWithQr = await Promise.all(
    tickets.map(async (ticket) => ({
      ticket,
      qrCodeDataUrl: await generateTicketQrCodeDataUrl(ticket.qr_payload),
    }))
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <style>{`@page { size: A4; margin: 16mm; }`}</style>

      <div className="flex items-center justify-between print:hidden">
        <Link
          href="/admin/orders"
          className={buttonVariants({ variant: "ghost" })}
        >
          <ArrowLeft /> Voltar
        </Link>
        <PrintButton />
      </div>

      <div className="rounded-2xl border border-border bg-card p-8 print:rounded-none print:border-0 print:bg-white print:p-0 print:text-black">
        <header className="mb-6 flex flex-col gap-1 border-b border-border pb-6 print:border-black/20">
          <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase print:text-black/60">
            {eventName}
          </p>
          <h1 className="font-display text-2xl font-black text-foreground uppercase print:text-black">
            Comprovante do pedido
          </h1>
          <p className="text-xs text-muted-foreground print:text-black/60">
            Pedido {order.id}
          </p>
        </header>

        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InfoField label="Comprador" value={order.buyer_name} />
          <InfoField label="E-mail" value={order.buyer_email} />
          <InfoField label="Telefone" value={order.buyer_phone ?? "—"} />
          <InfoField label="CPF" value={order.buyer_document ?? "—"} />
          <InfoField label="Criado em" value={formatDateTime(order.created_at)} />
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground uppercase print:text-black/60">
              Status
            </span>
            <OrderStatusBadge status={order.status} />
          </div>
        </section>

        <section className="mb-6">
          <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase print:text-black/60">
            Itens
          </h2>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground uppercase print:border-black/20 print:text-black/60">
                <th className="py-2 font-medium">Lote</th>
                <th className="py-2 font-medium">Qtd.</th>
                <th className="py-2 font-medium">Valor unit.</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0 print:border-black/10">
                  <td className="py-2 text-foreground print:text-black">{item.ticketTypeName}</td>
                  <td className="py-2 text-foreground print:text-black">{item.quantity}</td>
                  <td className="py-2 text-foreground print:text-black">
                    {formatCents(item.unit_price_cents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-right font-display text-lg font-black text-foreground print:text-black">
            Total: {formatCents(order.total_cents)}
          </p>
        </section>

        {ticketsWithQr.length > 0 ? (
          <section className="flex flex-col gap-4">
            <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase print:text-black/60">
              Ingressos
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {ticketsWithQr.map(({ ticket, qrCodeDataUrl }) => (
                <div
                  key={ticket.id}
                  className="flex flex-col items-center gap-3 rounded-xl border border-border p-5 text-center print:break-inside-avoid print:border-black/20"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- data URL gerado dinamicamente, não é asset estático */}
                  <img
                    src={qrCodeDataUrl}
                    alt={`QR Code do ingresso ${ticket.code}`}
                    className="size-40 rounded-lg bg-white p-2"
                  />
                  <div className="font-mono text-base font-bold tracking-wider text-foreground print:text-black">
                    {ticket.code}
                  </div>
                  <div className="text-sm text-muted-foreground print:text-black/70">
                    {ticket.ticketTypeName} · {ticket.buyer_name}
                  </div>
                  <TicketStatusBadge status={ticket.status} />
                  {ticket.checked_in_at ? (
                    <span className="text-xs text-muted-foreground print:text-black/60">
                      Check-in em {formatDateTime(ticket.checked_in_at)}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nenhum ingresso emitido ainda para este pedido (só pedidos pagos geram ingresso).
          </p>
        )}
      </div>
    </div>
  );
}

function InfoField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground uppercase print:text-black/60">
        {label}
      </span>
      <span className="text-sm text-foreground print:text-black">{value}</span>
    </div>
  );
}
