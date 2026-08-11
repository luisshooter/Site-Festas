import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@sitefestas/shared/supabase/server";
import { getAdminSession } from "@sitefestas/shared/auth/getAdminSession";
import { verifyTicketPayload } from "@sitefestas/shared/qrcode/sign";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, CheckinResult } from "@sitefestas/shared/types/database";

// Usa node:crypto (indiretamente, via lib/qrcode/sign.ts) — runtime Node.js
// explícito.
export const runtime = "nodejs";

type VerifyBody = {
  signedPayload?: string;
  location?: string;
};

async function insertCheckin(
  supabase: SupabaseClient<Database>,
  params: {
    ticketId: string | null;
    validatedBy: string;
    location?: string | null;
    result: CheckinResult;
  }
): Promise<void> {
  const { error } = await supabase.from("checkins").insert({
    ticket_id: params.ticketId,
    validated_by: params.validatedBy,
    location: params.location ?? null,
    result: params.result,
  });

  if (error) {
    console.error("POST /api/tickets/verify: falha ao registrar checkin", error);
  }
}

/**
 * POST /api/tickets/verify
 *
 * Consome o scanner de check-in do Admin (Agente 4 constrói a UI). Requer
 * sessão de admin válida (`getAdminSession`) — sem sessão, 401.
 *
 * Body: `{ signedPayload, location? }`.
 *
 * Respostas:
 * - Assinatura inválida/adulterada ou ticket inexistente/cancelado:
 *   `{ result: 'invalid' }` (loga um checkin com `ticket_id: null` quando não
 *   há ticket resolvível — `checkins.ticket_id` é nullable por causa disso).
 * - Ticket já usado: `{ result: 'duplicate', checkedInAt, buyerName }`.
 * - Ticket válido: marca `used` + `checked_in_at = now()`, retorna
 *   `{ result: 'valid', buyerName, ticketTypeName }`.
 */
export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: VerifyBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const { signedPayload, location } = body ?? {};
  if (!signedPayload) {
    return NextResponse.json({ error: "signedPayload é obrigatório." }, { status: 400 });
  }

  const supabase = createServiceRoleClient();
  const payload = verifyTicketPayload(signedPayload);

  if (!payload) {
    await insertCheckin(supabase, {
      ticketId: null,
      validatedBy: session.userId,
      location,
      result: "invalid",
    });
    return NextResponse.json({ result: "invalid" });
  }

  const { data: ticket, error: ticketError } = await supabase
    .from("tickets")
    .select("id, status, checked_in_at, buyer_name, ticket_type_id")
    .eq("id", payload.ticketId)
    .maybeSingle();

  if (ticketError || !ticket) {
    await insertCheckin(supabase, {
      ticketId: null,
      validatedBy: session.userId,
      location,
      result: "invalid",
    });
    return NextResponse.json({ result: "invalid" });
  }

  if (ticket.status === "used") {
    await insertCheckin(supabase, {
      ticketId: ticket.id,
      validatedBy: session.userId,
      location,
      result: "duplicate",
    });
    return NextResponse.json({
      result: "duplicate",
      checkedInAt: ticket.checked_in_at,
      buyerName: ticket.buyer_name,
    });
  }

  if (ticket.status === "cancelled") {
    // Não previsto explicitamente nas 3 opções do spec original (que só
    // cobre 'valid'/'used'), mas 'cancelled' é um status real da tabela
    // `tickets` (ex: reembolso) — tratado como 'invalid' no check-in.
    await insertCheckin(supabase, {
      ticketId: ticket.id,
      validatedBy: session.userId,
      location,
      result: "invalid",
    });
    return NextResponse.json({ result: "invalid" });
  }

  // status === 'valid'
  const checkedInAt = new Date().toISOString();

  const { data: updatedTickets, error: updateError } = await supabase
    .from("tickets")
    .update({ status: "used", checked_in_at: checkedInAt })
    .eq("id", ticket.id)
    .eq("status", "valid")
    .select("id");

  if (updateError) {
    console.error("POST /api/tickets/verify: falha ao marcar ticket como used", updateError);
    return NextResponse.json({ error: "Erro ao validar ingresso." }, { status: 500 });
  }

  if (!updatedTickets || updatedTickets.length === 0) {
    // Corrida: outro check-in concorrente já validou este ticket entre o
    // SELECT e o UPDATE acima. Trata como duplicado.
    await insertCheckin(supabase, {
      ticketId: ticket.id,
      validatedBy: session.userId,
      location,
      result: "duplicate",
    });
    return NextResponse.json({
      result: "duplicate",
      checkedInAt: ticket.checked_in_at,
      buyerName: ticket.buyer_name,
    });
  }

  const { data: ticketType } = await supabase
    .from("ticket_types")
    .select("name")
    .eq("id", ticket.ticket_type_id)
    .maybeSingle();

  await insertCheckin(supabase, {
    ticketId: ticket.id,
    validatedBy: session.userId,
    location,
    result: "valid",
  });

  return NextResponse.json({
    result: "valid",
    buyerName: ticket.buyer_name,
    ticketTypeName: ticketType?.name ?? null,
  });
}
