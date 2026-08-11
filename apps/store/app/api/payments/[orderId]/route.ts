import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@sitefestas/shared/supabase/server";

export const runtime = "nodejs";

/**
 * GET /api/payments/[orderId]
 *
 * Polling de status de pagamento pelo client. Roda com `service_role` e
 * retorna SÓ os campos necessários (`status`, `expiresAt`) — nunca expõe o
 * `order` inteiro (dados do comprador, valores, etc). `orders` não tem
 * policy de SELECT para `anon` de propósito (ver `supabase/migrations`); é
 * exatamente esta rota que faz esse papel de forma controlada.
 *
 * Se `expires_at` já passou e o status ainda é `pending`, atualiza para
 * `expired` antes de responder.
 *
 * LIMITAÇÃO CONHECIDA: como `app/api/orders/route.ts` não reserva estoque no
 * momento da criação do pedido (só valida disponibilidade de forma
 * best-effort, sem lock — `quantity_sold` só é incrementado quando o
 * pagamento é de fato confirmado no webhook), não há nada para "liberar" no
 * estoque aqui quando um pedido expira. Marcar o order como `expired` é
 * suficiente.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params;

  if (!orderId) {
    return NextResponse.json({ error: "orderId ausente." }, { status: 400 });
  }

  const supabase = createServiceRoleClient();

  const { data: order, error } = await supabase
    .from("orders")
    .select("status, expires_at")
    .eq("id", orderId)
    .maybeSingle();

  if (error || !order) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  let status = order.status;
  const expiresAt = order.expires_at;

  if (status === "pending" && expiresAt && new Date(expiresAt).getTime() < Date.now()) {
    status = "expired";

    // `.eq('status', 'pending')` evita sobrescrever um status que tenha
    // mudado concorrentemente (ex: o webhook acabou de marcar como 'paid'
    // entre o SELECT acima e este UPDATE).
    const { error: updateError } = await supabase
      .from("orders")
      .update({ status: "expired" })
      .eq("id", orderId)
      .eq("status", "pending");

    if (updateError) {
      console.error("GET /api/payments/[orderId]: falha ao marcar order como expired", updateError);
    }
  }

  return NextResponse.json({ status, expiresAt });
}
