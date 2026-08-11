import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@sitefestas/shared/supabase/server";
import { getDecryptedAccessToken } from "@sitefestas/shared/mercadopago/settings";
import { createPixPayment } from "@sitefestas/shared/mercadopago/client";

// Usa node:crypto (indiretamente, via lib/mercadopago/settings.ts) — runtime
// Node.js explícito, não edge.
export const runtime = "nodejs";

const ORDER_EXPIRATION_MINUTES = 30;

type OrderItemInput = {
  ticketTypeId: string;
  quantity: number;
};

type CreateOrderBody = {
  eventId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
  buyerDocument?: string;
  items: OrderItemInput[];
};

/**
 * POST /api/orders
 *
 * Cria um pedido (order + order_items) e gera a cobrança Pix correspondente.
 *
 * LIMITAÇÃO CONHECIDA (documentada conforme pedido no escopo): não há
 * transação real entre a criação do `order`, dos `order_items` e a chamada à
 * API do Mercado Pago — são passos sequenciais usando o client `service_role`.
 * Em caso de falha em um passo posterior, tentamos um rollback manual
 * (delete dos registros já criados), mas isso não é atômico (ex: uma queda
 * de processo entre os passos pode deixar um `order` órfão sem
 * `order_items`/pagamento). Para o volume esperado de um site de venda de
 * ingressos por evento, esse risco foi considerado aceitável; se necessário
 * no futuro, mover para uma função RPC única (`plpgsql`) que faz tudo dentro
 * de uma transação do Postgres resolveria isso.
 *
 * Também não há reserva/lock de estoque: a checagem de
 * `quantity_total - quantity_sold` abaixo é feita no momento da criação do
 * pedido, mas `quantity_sold` só é de fato incrementado quando o pagamento é
 * confirmado no webhook (`app/api/webhooks/mercadopago/route.ts`). Ou seja,
 * dois pedidos concorrentes podem ser criados para o mesmo último ingresso
 * disponível — só o que for pago primeiro efetivamente consome o estoque.
 *
 * Resposta: `{ orderId, qrCode, qrCodeBase64, expiresAt }`.
 */
export async function POST(request: Request) {
  let body: CreateOrderBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const { eventId, buyerName, buyerEmail, buyerPhone, buyerDocument, items } = body ?? {};

  if (
    !eventId ||
    !buyerName ||
    !buyerEmail ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return NextResponse.json(
      { error: "Campos obrigatórios ausentes (eventId, buyerName, buyerEmail, items)." },
      { status: 400 }
    );
  }

  for (const item of items) {
    if (!item?.ticketTypeId || !Number.isInteger(item.quantity) || item.quantity <= 0) {
      return NextResponse.json({ error: "Item de pedido inválido." }, { status: 400 });
    }
  }

  const supabase = createServiceRoleClient();

  // 1. Evento precisa existir e estar publicado.
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, name, status")
    .eq("id", eventId)
    .maybeSingle();

  if (eventError || !event || event.status !== "published") {
    return NextResponse.json(
      { error: "Evento não encontrado ou indisponível." },
      { status: 404 }
    );
  }

  // 2. Carrega os lotes comprados e valida estoque disponível.
  const ticketTypeIds = items.map((i) => i.ticketTypeId);
  const { data: ticketTypes, error: ticketTypesError } = await supabase
    .from("ticket_types")
    .select("id, event_id, name, price_cents, quantity_total, quantity_sold")
    .in("id", ticketTypeIds);

  if (ticketTypesError || !ticketTypes || ticketTypes.length !== new Set(ticketTypeIds).size) {
    return NextResponse.json({ error: "Lote de ingresso inválido." }, { status: 400 });
  }

  let totalCents = 0;
  for (const item of items) {
    const ticketType = ticketTypes.find((t) => t.id === item.ticketTypeId);
    if (!ticketType || ticketType.event_id !== eventId) {
      return NextResponse.json(
        { error: "Lote não pertence a este evento." },
        { status: 400 }
      );
    }
    const available = ticketType.quantity_total - ticketType.quantity_sold;
    if (item.quantity > available) {
      return NextResponse.json(
        { error: `Estoque insuficiente para "${ticketType.name}".` },
        { status: 409 }
      );
    }
    totalCents += ticketType.price_cents * item.quantity;
  }

  // 3. Access token do organizador (Mercado Pago) para este evento.
  const accessToken = await getDecryptedAccessToken(eventId);
  if (!accessToken) {
    return NextResponse.json(
      { error: "Pagamento não configurado para este evento." },
      { status: 500 }
    );
  }

  // 4. Cria o order (status pending).
  const fallbackExpiresAt = new Date(
    Date.now() + ORDER_EXPIRATION_MINUTES * 60 * 1000
  ).toISOString();

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      event_id: eventId,
      buyer_name: buyerName,
      buyer_email: buyerEmail,
      buyer_phone: buyerPhone ?? null,
      buyer_document: buyerDocument ?? null,
      status: "pending",
      total_cents: totalCents,
      expires_at: fallbackExpiresAt,
    })
    .select("id")
    .single();

  if (orderError || !order) {
    console.error("POST /api/orders: falha ao criar order", orderError);
    return NextResponse.json({ error: "Erro ao criar pedido." }, { status: 500 });
  }

  // 5. Cria os order_items.
  const orderItemsPayload = items.map((item) => {
    const ticketType = ticketTypes.find((t) => t.id === item.ticketTypeId)!;
    return {
      order_id: order.id,
      ticket_type_id: item.ticketTypeId,
      quantity: item.quantity,
      unit_price_cents: ticketType.price_cents,
    };
  });

  const { error: itemsError } = await supabase.from("order_items").insert(orderItemsPayload);

  if (itemsError) {
    console.error(
      "POST /api/orders: falha ao criar order_items, revertendo order",
      itemsError
    );
    await supabase.from("orders").delete().eq("id", order.id);
    return NextResponse.json({ error: "Erro ao criar itens do pedido." }, { status: 500 });
  }

  // 6. Cria a cobrança Pix no Mercado Pago.
  let pixPayment;
  try {
    pixPayment = await createPixPayment({
      accessToken,
      amountCents: totalCents,
      description: `Ingressos — ${event.name}`,
      payerEmail: buyerEmail,
      payerFirstName: buyerName.trim().split(/\s+/)[0] || buyerName,
      payerDocument: buyerDocument,
      externalReference: order.id,
    });
  } catch (err) {
    console.error("POST /api/orders: falha ao criar cobrança Pix, revertendo order", err);
    await supabase.from("order_items").delete().eq("order_id", order.id);
    await supabase.from("orders").delete().eq("id", order.id);
    return NextResponse.json({ error: "Erro ao gerar cobrança Pix." }, { status: 502 });
  }

  // 7. Persiste os dados do Pix no order.
  const expiresAt = pixPayment.date_of_expiration ?? fallbackExpiresAt;

  const { error: updateError } = await supabase
    .from("orders")
    .update({
      mp_payment_id: String(pixPayment.id),
      mp_pix_qr_code: pixPayment.qr_code,
      mp_pix_qr_code_base64: pixPayment.qr_code_base64,
      expires_at: expiresAt,
    })
    .eq("id", order.id);

  if (updateError) {
    console.error(
      "POST /api/orders: falha ao persistir dados do Pix no order",
      updateError
    );
  }

  return NextResponse.json({
    orderId: order.id,
    qrCode: pixPayment.qr_code,
    qrCodeBase64: pixPayment.qr_code_base64,
    expiresAt,
  });
}
