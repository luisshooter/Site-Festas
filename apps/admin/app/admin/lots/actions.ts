"use server";

import { revalidatePath } from "next/cache";
import { createServiceRoleClient } from "@sitefestas/shared/supabase/server";
import { getAdminSession } from "@sitefestas/shared/auth/getAdminSession";
import { parseReaisToCents } from "@/components/admin/format";

export interface LotActionResult {
  ok: boolean;
  message: string;
}

/** Textarea "um benefício por linha" -> `ticket_types.benefits` (jsonb,
 * array de strings — o formato que `normalizeBenefits` do Frontend Público
 * já sabe ler, ver `components/public/format.ts`). */
function parseBenefits(raw: string): string[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Cria (sem `lotId`) ou atualiza (com `lotId`) um lote. */
export async function upsertLotAction(formData: FormData): Promise<LotActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: "Sessão expirada. Faça login novamente." };

  const lotId = String(formData.get("lotId") ?? "").trim();
  const eventId = String(formData.get("eventId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const priceReais = String(formData.get("price") ?? "").trim();
  const quantityTotalRaw = String(formData.get("quantityTotal") ?? "").trim();
  const benefitsRaw = String(formData.get("benefits") ?? "");
  const refundPolicy = String(formData.get("refundPolicy") ?? "").trim();
  const sortOrderRaw = String(formData.get("sortOrder") ?? "0").trim();

  if (!eventId) return { ok: false, message: "Evento inválido." };
  if (!name) return { ok: false, message: "O nome do lote é obrigatório." };

  const quantityTotal = Number.parseInt(quantityTotalRaw, 10);
  if (!Number.isFinite(quantityTotal) || quantityTotal < 0) {
    return { ok: false, message: "Quantidade total inválida." };
  }

  const sortOrder = Number.parseInt(sortOrderRaw, 10);
  const priceCents = parseReaisToCents(priceReais);
  const benefits = parseBenefits(benefitsRaw);

  try {
    const supabase = createServiceRoleClient();

    if (lotId) {
      // Não deixa reduzir o total abaixo do que já foi vendido.
      const { data: current, error: currentError } = await supabase
        .from("ticket_types")
        .select("quantity_sold")
        .eq("id", lotId)
        .maybeSingle();

      if (currentError || !current) return { ok: false, message: "Lote não encontrado." };
      if (quantityTotal < current.quantity_sold) {
        return {
          ok: false,
          message: `Quantidade total não pode ser menor que os ${current.quantity_sold} já vendidos.`,
        };
      }

      const { error } = await supabase
        .from("ticket_types")
        .update({
          name,
          description: description || null,
          price_cents: priceCents,
          quantity_total: quantityTotal,
          benefits,
          refund_policy: refundPolicy || null,
          sort_order: Number.isFinite(sortOrder) ? sortOrder : 0,
        })
        .eq("id", lotId);

      if (error) throw error;
    } else {
      const { error } = await supabase.from("ticket_types").insert({
        event_id: eventId,
        name,
        description: description || null,
        price_cents: priceCents,
        quantity_total: quantityTotal,
        benefits,
        refund_policy: refundPolicy || null,
        sort_order: Number.isFinite(sortOrder) ? sortOrder : 0,
      });

      if (error) throw error;
    }

    revalidatePath("/admin/lots");
    revalidatePath("/admin");
    return { ok: true, message: lotId ? "Lote atualizado." : "Lote criado." };
  } catch (err) {
    console.error("upsertLotAction: falha ao salvar lote", err);
    return { ok: false, message: "Não foi possível salvar o lote." };
  }
}

/** Exclui um lote — só permitido enquanto `quantity_sold === 0` (nada foi
 * vendido ainda), já que `order_items.ticket_type_id` referencia o lote com
 * `ON DELETE RESTRICT` (o Postgres bloquearia mesmo assim; checamos antes
 * pra devolver uma mensagem clara em vez de um erro de FK cru). */
export async function deleteLotAction(formData: FormData): Promise<LotActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: "Sessão expirada. Faça login novamente." };

  const lotId = String(formData.get("lotId") ?? "").trim();
  if (!lotId) return { ok: false, message: "Lote inválido." };

  try {
    const supabase = createServiceRoleClient();

    const { data: current, error: currentError } = await supabase
      .from("ticket_types")
      .select("quantity_sold")
      .eq("id", lotId)
      .maybeSingle();

    if (currentError || !current) return { ok: false, message: "Lote não encontrado." };
    if (current.quantity_sold > 0) {
      return { ok: false, message: "Não é possível excluir um lote com ingressos já vendidos." };
    }

    const { error } = await supabase.from("ticket_types").delete().eq("id", lotId);
    if (error) throw error;

    revalidatePath("/admin/lots");
    revalidatePath("/admin");
    return { ok: true, message: "Lote excluído." };
  } catch (err) {
    console.error("deleteLotAction: falha ao excluir lote", err);
    return { ok: false, message: "Não foi possível excluir o lote." };
  }
}
