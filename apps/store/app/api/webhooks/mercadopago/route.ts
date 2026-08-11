import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@sitefestas/shared/supabase/server";
import { getDecryptedAccessToken } from "@sitefestas/shared/mercadopago/settings";
import { getPixPayment } from "@sitefestas/shared/mercadopago/getPayment";
import { signTicketPayload, generateTicketCode } from "@sitefestas/shared/qrcode/sign";
import { generateTicketQrCodeDataUrl } from "@sitefestas/shared/qrcode/generate";
import { sendTicketEmail } from "@sitefestas/shared/email/sendTicketEmail";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@sitefestas/shared/types/database";

// Usa node:crypto diretamente (HMAC da assinatura do webhook) — runtime
// Node.js explícito, nunca edge.
export const runtime = "nodejs";

type ServiceRoleClient = SupabaseClient<Database>;

/**
 * O Mercado Pago manda a notificação tanto via corpo JSON
 * (`{ type: "payment", data: { id } }`, webhooks v2) quanto via query string
 * (`?data.id=...&type=payment`, ou o formato legado de IPN
 * `?topic=payment&id=...`), dependendo da configuração da aplicação. Trata
 * os dois formatos.
 */
function extractPaymentId(body: unknown, url: URL): string | null {
  const b = body as { data?: { id?: unknown }; type?: unknown; id?: unknown } | null;

  if (b?.data?.id) return String(b.data.id);
  if (b?.type === "payment" && b?.id) return String(b.id);

  const dataIdFromQuery = url.searchParams.get("data.id");
  if (dataIdFromQuery) return dataIdFromQuery;

  const legacyId = url.searchParams.get("id");
  const legacyTopic = url.searchParams.get("topic") ?? url.searchParams.get("type");
  if (legacyId && (legacyTopic === "payment" || legacyTopic === null)) {
    return legacyId;
  }

  return null;
}

/**
 * Checagem best-effort da assinatura `x-signature` do Mercado Pago usando
 * `MERCADOPAGO_WEBHOOK_SECRET`. NÃO bloqueia o processamento se ausente ou
 * se não bater — a fonte de verdade real é a confirmação direta na API do MP
 * (`getPixPayment`, passo 4 abaixo), conforme pedido explicitamente no
 * escopo deste agente ("nunca confiar só no payload do webhook"). Isso só
 * adiciona um log de alerta para investigação/observabilidade quando o
 * segredo está configurado e a assinatura não confere.
 */
function logSignatureMismatch(request: Request, url: URL): void {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return;

  const signatureHeader = request.headers.get("x-signature");
  const requestId = request.headers.get("x-request-id");
  const dataId = url.searchParams.get("data.id") ?? url.searchParams.get("id");

  if (!signatureHeader || !requestId || !dataId) {
    console.warn(
      "Mercado Pago webhook: headers de assinatura ausentes, pulando checagem de assinatura."
    );
    return;
  }

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((pair) => {
      const [key, value] = pair.split("=");
      return [key?.trim(), value?.trim()];
    })
  );

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return;

  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const expected = crypto.createHmac("sha256", secret).update(manifest).digest("hex");

  if (expected !== v1) {
    console.warn(
      "Mercado Pago webhook: assinatura x-signature não confere (seguindo o processamento — o status é reconfirmado direto na API do Mercado Pago antes de qualquer order ser marcado como pago)."
    );
  }
}

type PaidOrder = {
  id: string;
  event_id: string;
  buyer_name: string;
  buyer_email: string;
};

async function markOrderAsPaidAndIssueTickets(
  supabase: ServiceRoleClient,
  order: PaidOrder
): Promise<void> {
  // `.eq('status', 'pending')` evita reprocessar caso duas notificações
  // diferentes para o mesmo pagamento cheguem em paralelo.
  const { data: updatedOrders, error: orderUpdateError } = await supabase
    .from("orders")
    .update({ status: "paid" })
    .eq("id", order.id)
    .eq("status", "pending")
    .select("id");

  if (orderUpdateError) {
    console.error("Webhook MP: falha ao marcar order como paid", order.id, orderUpdateError);
    return;
  }

  if (!updatedOrders || updatedOrders.length === 0) {
    // Já estava paid (corrida com outra notificação) — nada a fazer.
    return;
  }

  const { data: event } = await supabase
    .from("events")
    .select("name")
    .eq("id", order.event_id)
    .maybeSingle();

  const { data: orderItems, error: itemsError } = await supabase
    .from("order_items")
    .select("ticket_type_id, quantity")
    .eq("order_id", order.id);

  if (itemsError || !orderItems || orderItems.length === 0) {
    console.error("Webhook MP: falha ao carregar order_items do order pago", order.id, itemsError);
    return;
  }

  const ticketsToInsert: {
    id: string;
    order_id: string;
    ticket_type_id: string;
    code: string;
    qr_payload: string;
    buyer_name: string;
  }[] = [];

  for (const item of orderItems) {
    for (let i = 0; i < item.quantity; i++) {
      const ticketId = crypto.randomUUID();
      const qrPayload = signTicketPayload({
        ticketId,
        orderId: order.id,
        eventId: order.event_id,
      });
      ticketsToInsert.push({
        id: ticketId,
        order_id: order.id,
        ticket_type_id: item.ticket_type_id,
        code: generateTicketCode(),
        qr_payload: qrPayload,
        buyer_name: order.buyer_name,
      });
    }
  }

  const { data: insertedTickets, error: ticketsError } = await supabase
    .from("tickets")
    .insert(ticketsToInsert)
    .select("id, code, qr_payload, ticket_type_id");

  if (ticketsError || !insertedTickets) {
    console.error("Webhook MP: falha ao criar tickets do order pago", order.id, ticketsError);
    return;
  }

  // Incremento atômico de quantity_sold por lote (função Postgres — ver
  // supabase/migrations/0001_init.sql para a discussão da limitação de
  // concorrência entre a criação do order e este passo).
  for (const item of orderItems) {
    const { error: rpcError } = await supabase.rpc("increment_ticket_type_sold", {
      p_ticket_type_id: item.ticket_type_id,
      p_quantity: item.quantity,
    });
    if (rpcError) {
      console.error(
        "Webhook MP: falha ao incrementar quantity_sold do ticket_type",
        item.ticket_type_id,
        rpcError
      );
    }
  }

  // Geração dos QR PNGs + envio do e-mail é best-effort: o pagamento já foi
  // confirmado e os tickets já existem no banco independente do e-mail sair.
  try {
    const ticketsForEmail = await Promise.all(
      insertedTickets.map(async (ticket) => ({
        code: ticket.code,
        qrCodeDataUrl: await generateTicketQrCodeDataUrl(ticket.qr_payload),
      }))
    );

    await sendTicketEmail({
      to: order.buyer_email,
      buyerName: order.buyer_name,
      eventName: event?.name ?? "seu evento",
      tickets: ticketsForEmail,
    });
  } catch (err) {
    console.error(
      "Webhook MP: falha ao gerar QR Codes / enviar e-mail de ingressos do order",
      order.id,
      err
    );
  }
}

/**
 * POST /api/webhooks/mercadopago
 *
 * Sempre responde 200 (mesmo em erros de negócio esperados) para evitar
 * retry storm do Mercado Pago — erros são apenas logados no console.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  logSignatureMismatch(request, url);

  const paymentId = extractPaymentId(body, url);

  if (!paymentId) {
    console.error("Webhook MP: não foi possível extrair payment id.", {
      body,
      query: url.search,
    });
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const notificationId = `payment:${paymentId}`;
  const supabase = createServiceRoleClient();

  // Idempotência: INSERT ... ON CONFLICT (mp_notification_id) DO NOTHING via
  // upsert + ignoreDuplicates. Se nada foi inserido, já foi processado antes.
  const { data: insertedLogRows, error: logError } = await supabase
    .from("payment_webhooks_log")
    .upsert(
      { mp_notification_id: notificationId, payload: (body as never) ?? { query: url.search } },
      { onConflict: "mp_notification_id", ignoreDuplicates: true }
    )
    .select("id");

  if (logError) {
    console.error("Webhook MP: falha ao gravar log de idempotência", logError);
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  if (!insertedLogRows || insertedLogRows.length === 0) {
    // Já processado — não reprocessa.
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const webhookLogId = insertedLogRows[0].id;

  try {
    // Descobre o event_id a partir do mp_payment_id (a notificação só traz o
    // payment_id do MP, não o event_id/order_id do nosso banco).
    const { data: order, error: orderLookupError } = await supabase
      .from("orders")
      .select("id, event_id, status, buyer_name, buyer_email")
      .eq("mp_payment_id", paymentId)
      .maybeSingle();

    if (orderLookupError) {
      console.error("Webhook MP: erro ao buscar order pelo mp_payment_id", orderLookupError);
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    if (!order) {
      // Caso recuperável: pode ser uma notificação chegando antes de
      // POST /api/orders terminar de salvar mp_payment_id no order. O MP
      // reenvia notificações não confirmadas, então não é preciso fazer
      // retry manual aqui.
      console.error(
        "Webhook MP: nenhum order encontrado para mp_payment_id",
        paymentId,
        "— aguardando retry do Mercado Pago."
      );
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    const accessToken = await getDecryptedAccessToken(order.event_id);
    if (!accessToken) {
      console.error(
        "Webhook MP: nenhum access token configurado para o evento",
        order.event_id
      );
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    // Nunca confia no payload bruto do webhook — confirma o status real
    // direto na API do Mercado Pago.
    const payment = await getPixPayment({ accessToken, paymentId });

    if (payment.status === "approved") {
      if (order.status !== "paid") {
        await markOrderAsPaidAndIssueTickets(supabase, order);
      }
    } else {
      console.log(
        `Webhook MP: pagamento ${paymentId} com status "${payment.status}" — nenhuma ação tomada.`
      );
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("Webhook MP: erro inesperado ao processar notificação", err);
    return NextResponse.json({ ok: true }, { status: 200 });
  } finally {
    const { error: markProcessedError } = await supabase
      .from("payment_webhooks_log")
      .update({ processed_at: new Date().toISOString() })
      .eq("id", webhookLogId);

    if (markProcessedError) {
      console.error(
        "Webhook MP: falha ao marcar payment_webhooks_log como processado",
        markProcessedError
      );
    }
  }
}
