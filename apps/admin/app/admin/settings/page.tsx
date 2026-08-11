import { createServiceRoleClient } from "@sitefestas/shared/supabase/server";
import { decryptAccessToken } from "@sitefestas/shared/mercadopago/settings";
import { getCurrentEvent } from "@/components/admin/queries";
import { EventSettingsForm } from "@/components/admin/event-settings-form";
import { PaymentSettingsForm } from "@/components/admin/payment-settings-form";

export const dynamic = "force-dynamic";

/**
 * Busca `payment_settings` do evento e descriptografa o Access Token SÓ
 * NO SERVIDOR, devolvendo apenas os últimos 4 caracteres — é isso (e nunca
 * o token inteiro) que chega no client component do formulário via props.
 * Nunca lança: sem projeto Supabase real conectado, degrada pra "não
 * configurado" em vez de quebrar a página (mesmo padrão do resto do admin).
 */
async function getPaymentSettingsSummary(
  eventId: string
): Promise<{ accessTokenLast4: string | null; publicKey: string | null }> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("payment_settings")
      .select("mp_access_token_encrypted, mp_public_key")
      .eq("event_id", eventId)
      .maybeSingle();

    if (error || !data) return { accessTokenLast4: null, publicKey: null };

    let accessTokenLast4: string | null = null;
    if (data.mp_access_token_encrypted) {
      try {
        const decrypted = decryptAccessToken(data.mp_access_token_encrypted);
        accessTokenLast4 = decrypted.slice(-4);
      } catch (err) {
        console.error("getPaymentSettingsSummary: falha ao descriptografar token", err);
      }
    }

    return { accessTokenLast4, publicKey: data.mp_public_key };
  } catch (err) {
    console.error("getPaymentSettingsSummary: falha inesperada", err);
    return { accessTokenLast4: null, publicKey: null };
  }
}

export default async function AdminSettingsPage() {
  const event = await getCurrentEvent();
  const paymentSummary = event
    ? await getPaymentSettingsSummary(event.id)
    : { accessTokenLast4: null, publicKey: null };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase">
          Configurações
        </p>
        <h1 className="font-display text-2xl font-black text-foreground uppercase sm:text-3xl">
          Evento &amp; pagamento
        </h1>
      </div>

      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-4 font-display text-sm font-bold tracking-wide text-foreground uppercase">
          {event ? "Dados do evento" : "Criar evento"}
        </h2>
        <EventSettingsForm event={event} />
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-4 font-display text-sm font-bold tracking-wide text-foreground uppercase">
          Mercado Pago
        </h2>
        {event ? (
          <PaymentSettingsForm
            eventId={event.id}
            accessTokenLast4={paymentSummary.accessTokenLast4}
            publicKey={paymentSummary.publicKey}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Crie o evento acima primeiro — as credenciais de pagamento ficam vinculadas a ele.
          </p>
        )}
      </section>
    </div>
  );
}
