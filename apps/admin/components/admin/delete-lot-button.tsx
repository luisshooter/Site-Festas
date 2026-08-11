"use client";

import { useActionState } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { deleteLotAction, type LotActionResult } from "@/app/admin/lots/actions";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";

export function DeleteLotButton({ lotId, lotName }: { lotId: string; lotName: string }) {
  const [state, formAction, isPending] = useActionState<LotActionResult | null, FormData>(
    async (_prev, formData) => deleteLotAction(formData),
    null
  );

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="lotId" defaultValue={lotId} />
      <ConfirmSubmitButton
        confirmMessage={`Excluir o lote "${lotName}"? Essa ação não pode ser desfeita.`}
        disabled={isPending}
        className="flex items-center gap-1 text-xs font-medium text-destructive hover:underline disabled:opacity-50"
      >
        {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
        Excluir
      </ConfirmSubmitButton>
      {state && !state.ok ? (
        <span className="text-xs text-destructive">{state.message}</span>
      ) : null}
    </form>
  );
}
