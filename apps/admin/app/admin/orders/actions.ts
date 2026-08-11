"use server";

import { createServiceRoleClient } from "@sitefestas/shared/supabase/server";
import { getAdminSession } from "@sitefestas/shared/auth/getAdminSession";
import { generateTicketQrCodeDataUrl } from "@sitefestas/shared/qrcode/generate";
import { sendTicketEmail } from "@sitefestas/shared/email/sendTicketEmail";

export interface OrderActionResult {
  ok: boolean;
  message: string;
}

/**
 * Reenvia manualmente o e-mail com os ingressos de um pedido pago —
 * regenera o QR Code (PNG) a partir do `qr_payload` já salvo em cada
 * ticket (nunca gera um payload novo/reassina, só reconstrói a imagem).
 *
 * LIMITAÇÃO CONHECIDA: `sendTicketEmail` (Backend, `lib/email/sendTicketEmail.ts`)
 * nunca lança e não devolve um booleano de sucesso — qualquer erro do
 * Resend é só logado no console do servidor. Então "ok: true" aqui
 * significa "a chamada foi feita", não "a Resend confirmou a entrega". Não
 * dá pra melhorar isso sem alterar `lib/`, que é território do Backend.
 */
export async function resendTicketEmailAction(orderId: string): Promise<OrderActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: "Sessão expirada." };

  try {
    const supabase = createServiceRoleClient();

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, event_id, buyer_name, buyer_email, status")
      .eq("id", orderId)
      .maybeSingle();

    if (orderError || !order) return { ok: false, message: "Pedido não encontrado." };
    if (order.status !== "paid") {
      return { ok: false, message: "Só é possível reenviar e-mail de pedidos pagos." };
    }

    const [ticketsRes, eventRes] = await Promise.all([
      supabase.from("tickets").select("code, qr_payload").eq("order_id", orderId),
      supabase.from("events").select("name").eq("id", order.event_id).maybeSingle(),
    ]);

    if (ticketsRes.error || !ticketsRes.data || ticketsRes.data.length === 0) {
      return { ok: false, message: "Nenhum ingresso encontrado para este pedido." };
    }

    const tickets = await Promise.all(
      ticketsRes.data.map(async (t) => ({
        code: t.code,
        qrCodeDataUrl: await generateTicketQrCodeDataUrl(t.qr_payload),
      }))
    );

    await sendTicketEmail({
      to: order.buyer_email,
      buyerName: order.buyer_name,
      eventName: eventRes.data?.name ?? "Evento",
      tickets,
    });

    return { ok: true, message: "E-mail reenviado." };
  } catch (err) {
    console.error("resendTicketEmailAction: falha ao reenviar e-mail", err);
    return { ok: false, message: "Falha ao reenviar e-mail." };
  }
}
