"use client";

import { useActionState, type ReactNode } from "react";
import { Save, Loader2, Check, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  saveEventAction,
  type SettingsActionResult,
} from "@/app/admin/settings/actions";
import type { Event, EventStatus } from "@sitefestas/shared/types/database";

const STATUS_OPTIONS: { value: EventStatus; label: string }[] = [
  { value: "draft", label: "Rascunho (não visível publicamente)" },
  { value: "published", label: "Publicado (visível na landing)" },
  { value: "archived", label: "Arquivado" },
];

/** Converte um ISO em valor pronto pro `<input type="datetime-local">`,
 * sempre exibido no fuso de São Paulo (fuso de referência do evento). */
function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function EventSettingsForm({ event }: { event: Event | null }) {
  const [state, formAction, isPending] = useActionState<SettingsActionResult | null, FormData>(
    async (_prev, formData) => saveEventAction(formData),
    null
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="eventId" defaultValue={event?.id ?? ""} />

      <Field label="Nome do evento" htmlFor="name">
        <input
          id="name"
          name="name"
          type="text"
          required
          defaultValue={event?.name ?? ""}
          className={inputClass}
          placeholder="Ex: Festa de Fim de Ano"
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Data e hora" htmlFor="eventDate">
          <input
            id="eventDate"
            name="eventDate"
            type="datetime-local"
            defaultValue={toDatetimeLocalValue(event?.event_date ?? null)}
            className={inputClass}
          />
        </Field>

        <Field label="Status" htmlFor="status">
          <select
            id="status"
            name="status"
            defaultValue={event?.status ?? "draft"}
            className={inputClass}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Local" htmlFor="location">
        <input
          id="location"
          name="location"
          type="text"
          defaultValue={event?.location ?? ""}
          className={inputClass}
          placeholder="Ex: Espaço Villa, São Paulo - SP"
        />
      </Field>

      <Field
        label="URL do logo"
        htmlFor="logoUrl"
        hint="Upload de arquivo via Supabase Storage fica como próximo passo — por enquanto, cole a URL de uma imagem já hospedada."
      >
        <input
          id="logoUrl"
          name="logoUrl"
          type="url"
          defaultValue={event?.logo_url ?? ""}
          className={inputClass}
          placeholder="https://..."
        />
      </Field>

      <FormFeedback state={state} />

      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="animate-spin" /> : <Save />}
          {event ? "Salvar evento" : "Criar evento"}
        </Button>
      </div>
    </form>
  );
}

export const inputClass =
  "w-full rounded-lg border border-input bg-input/10 px-3.5 py-2.5 text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30";

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function FormFeedback({ state }: { state: SettingsActionResult | null }) {
  if (!state) return null;
  return (
    <p
      role="status"
      className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm ${
        state.ok
          ? "border border-primary/30 bg-primary/10 text-primary"
          : "border border-destructive/40 bg-destructive/10 text-destructive"
      }`}
    >
      {state.ok ? <Check className="size-4 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}
      {state.message}
    </p>
  );
}
