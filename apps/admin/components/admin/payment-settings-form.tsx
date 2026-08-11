"use client";

import { useActionState } from "react";
import { Save, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  savePaymentSettingsAction,
  type SettingsActionResult,
} from "@/app/admin/settings/actions";
import { Field, FormFeedback, inputClass } from "@/components/admin/event-settings-form";

interface PaymentSettingsFormProps {
  eventId: string;
  /** Só os últimos 4 caracteres do token — o valor completo NUNCA sai do
   * servidor (nem em props, nem em HTML). `null` quando ainda não há token
   * configurado. */
  accessTokenLast4: string | null;
  publicKey: string | null;
}

export function PaymentSettingsForm({
  eventId,
  accessTokenLast4,
  publicKey,
}: PaymentSettingsFormProps) {
  const [state, formAction, isPending] = useActionState<SettingsActionResult | null, FormData>(
    async (_prev, formData) => savePaymentSettingsAction(formData),
    null
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="eventId" defaultValue={eventId} />

      <div className="flex items-start gap-2.5 rounded-lg border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-accent">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" />
        <p>
          Dados sensíveis. O Access Token fica criptografado no banco e nunca é reexibido
          por completo — só os últimos 4 dígitos, pra confirmar qual credencial está ativa.
        </p>
      </div>

      <Field
        label="Access Token"
        htmlFor="accessToken"
        hint={
          accessTokenLast4
            ? "Deixe em branco para manter o token atual."
            : "Ainda não configurado."
        }
      >
        <input
          id="accessToken"
          name="accessToken"
          type="password"
          autoComplete="off"
          className={inputClass}
          placeholder={accessTokenLast4 ? `••••••••${accessTokenLast4}` : "Cole o Access Token do Mercado Pago"}
        />
      </Field>

      <Field label="Public Key" htmlFor="publicKey">
        <input
          id="publicKey"
          name="publicKey"
          type="text"
          autoComplete="off"
          defaultValue={publicKey ?? ""}
          className={inputClass}
          placeholder="APP_USR-... (não é secreta)"
        />
      </Field>

      <FormFeedback state={state} />

      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="animate-spin" /> : <Save />}
          Salvar pagamento
        </Button>
      </div>
    </form>
  );
}
