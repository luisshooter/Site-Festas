"use client";

import { useActionState } from "react";
import { Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormFeedback, inputClass } from "@/components/admin/event-settings-form";
import { upsertLotAction, type LotActionResult } from "@/app/admin/lots/actions";
import { centsToInputValue } from "@/components/admin/format";
import type { Json, TicketType } from "@sitefestas/shared/types/database";

function benefitsToTextarea(benefits: Json): string {
  if (!Array.isArray(benefits)) return "";
  return benefits.filter((b): b is string => typeof b === "string").join("\n");
}

interface LotFormProps {
  eventId: string;
  lot?: TicketType;
}

export function LotForm({ eventId, lot }: LotFormProps) {
  const [state, formAction, isPending] = useActionState<LotActionResult | null, FormData>(
    async (_prev, formData) => upsertLotAction(formData),
    null
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="eventId" defaultValue={eventId} />
      <input type="hidden" name="lotId" defaultValue={lot?.id ?? ""} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nome do lote" htmlFor={`name-${lot?.id ?? "new"}`}>
          <input
            id={`name-${lot?.id ?? "new"}`}
            name="name"
            type="text"
            required
            defaultValue={lot?.name ?? ""}
            className={inputClass}
            placeholder="Ex: 1º lote"
          />
        </Field>

        <Field label="Preço (R$)" htmlFor={`price-${lot?.id ?? "new"}`}>
          <input
            id={`price-${lot?.id ?? "new"}`}
            name="price"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={lot ? centsToInputValue(lot.price_cents) : "0.00"}
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="Descrição" htmlFor={`description-${lot?.id ?? "new"}`}>
        <textarea
          id={`description-${lot?.id ?? "new"}`}
          name="description"
          rows={2}
          defaultValue={lot?.description ?? ""}
          className={inputClass}
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="Quantidade total"
          htmlFor={`quantityTotal-${lot?.id ?? "new"}`}
          hint={lot ? `${lot.quantity_sold} já vendidos` : undefined}
        >
          <input
            id={`quantityTotal-${lot?.id ?? "new"}`}
            name="quantityTotal"
            type="number"
            min={lot?.quantity_sold ?? 0}
            required
            defaultValue={lot?.quantity_total ?? 100}
            className={inputClass}
          />
        </Field>

        <Field label="Ordem de exibição" htmlFor={`sortOrder-${lot?.id ?? "new"}`}>
          <input
            id={`sortOrder-${lot?.id ?? "new"}`}
            name="sortOrder"
            type="number"
            defaultValue={lot?.sort_order ?? 0}
            className={inputClass}
          />
        </Field>
      </div>

      <Field
        label="Benefícios (um por linha)"
        htmlFor={`benefits-${lot?.id ?? "new"}`}
      >
        <textarea
          id={`benefits-${lot?.id ?? "new"}`}
          name="benefits"
          rows={3}
          defaultValue={lot ? benefitsToTextarea(lot.benefits) : ""}
          className={inputClass}
          placeholder={"Open bar\nCamarote\nEstacionamento gratuito"}
        />
      </Field>

      <Field label="Política de reembolso" htmlFor={`refundPolicy-${lot?.id ?? "new"}`}>
        <textarea
          id={`refundPolicy-${lot?.id ?? "new"}`}
          name="refundPolicy"
          rows={2}
          defaultValue={lot?.refund_policy ?? ""}
          className={inputClass}
        />
      </Field>

      <FormFeedback state={state} />

      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="animate-spin" /> : <Save />}
          {lot ? "Salvar alterações" : "Criar lote"}
        </Button>
      </div>
    </form>
  );
}
