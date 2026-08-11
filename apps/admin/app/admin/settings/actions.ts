"use server";

import { revalidatePath } from "next/cache";
import { createServiceRoleClient } from "@sitefestas/shared/supabase/server";
import { getAdminSession } from "@sitefestas/shared/auth/getAdminSession";
import { encryptAccessToken } from "@sitefestas/shared/mercadopago/settings";
import type { EventStatus } from "@sitefestas/shared/types/database";

export interface SettingsActionResult {
  ok: boolean;
  message: string;
}

const EVENT_STATUSES: EventStatus[] = ["draft", "published", "archived"];

/** Cria o evento (se `eventId` vier vazio) ou atualiza o existente. Um único
 * evento por vez é o modelo assumido pelo painel (ver `queries.ts`). */
export async function saveEventAction(
  formData: FormData
): Promise<SettingsActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: "Sessão expirada. Faça login novamente." };

  const eventId = String(formData.get("eventId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const eventDateRaw = String(formData.get("eventDate") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const logoUrl = String(formData.get("logoUrl") ?? "").trim();
  const status = String(formData.get("status") ?? "draft").trim();

  if (!name) return { ok: false, message: "O nome do evento é obrigatório." };
  if (!EVENT_STATUSES.includes(status as EventStatus)) {
    return { ok: false, message: "Status inválido." };
  }

  // `datetime-local` não inclui timezone — interpretamos como horário de
  // São Paulo (fuso de referência do evento) na hora de gravar em UTC.
  const eventDate = eventDateRaw ? new Date(`${eventDateRaw}:00-03:00`).toISOString() : null;

  try {
    const supabase = createServiceRoleClient();

    if (eventId) {
      const { error } = await supabase
        .from("events")
        .update({
          name,
          event_date: eventDate,
          location: location || null,
          logo_url: logoUrl || null,
          status: status as EventStatus,
        })
        .eq("id", eventId);

      if (error) throw error;
    } else {
      const { error } = await supabase.from("events").insert({
        name,
        event_date: eventDate,
        location: location || null,
        logo_url: logoUrl || null,
        status: status as EventStatus,
      });

      if (error) throw error;
    }

    revalidatePath("/admin/settings");
    revalidatePath("/admin");
    return { ok: true, message: "Evento salvo com sucesso." };
  } catch (err) {
    console.error("saveEventAction: falha ao salvar evento", err);
    return { ok: false, message: "Não foi possível salvar o evento." };
  }
}

/**
 * Salva as credenciais do Mercado Pago. O Access Token só é
 * criptografado/gravado quando o campo vem preenchido — em branco significa
 * "manter o token atual" (o admin nunca vê o token completo de volta pra
 * poder decidir trocar só olhando os 4 últimos dígitos, então não faz
 * sentido exigir reenviar o valor inteiro a cada salvamento).
 */
export async function savePaymentSettingsAction(
  formData: FormData
): Promise<SettingsActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: "Sessão expirada. Faça login novamente." };

  const eventId = String(formData.get("eventId") ?? "").trim();
  const accessToken = String(formData.get("accessToken") ?? "").trim();
  const publicKey = String(formData.get("publicKey") ?? "").trim();

  if (!eventId) return { ok: false, message: "Crie o evento antes de configurar o pagamento." };

  try {
    const supabase = createServiceRoleClient();

    const { data: existing } = await supabase
      .from("payment_settings")
      .select("id")
      .eq("event_id", eventId)
      .maybeSingle();

    const patch: {
      mp_public_key: string | null;
      updated_by: string;
      mp_access_token_encrypted?: string;
    } = {
      mp_public_key: publicKey || null,
      updated_by: session.userId,
    };

    if (accessToken) {
      patch.mp_access_token_encrypted = encryptAccessToken(accessToken);
    }

    if (existing) {
      const { error } = await supabase
        .from("payment_settings")
        .update(patch)
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("payment_settings").insert({
        event_id: eventId,
        mp_public_key: patch.mp_public_key,
        mp_access_token_encrypted: patch.mp_access_token_encrypted ?? null,
        updated_by: session.userId,
      });
      if (error) throw error;
    }

    revalidatePath("/admin/settings");
    return { ok: true, message: "Configurações de pagamento salvas." };
  } catch (err) {
    console.error("savePaymentSettingsAction: falha ao salvar", err);
    return { ok: false, message: "Não foi possível salvar as configurações de pagamento." };
  }
}
