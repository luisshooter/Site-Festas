import type { Json } from "@sitefestas/shared/types/database";

const BR_TIME_ZONE = "America/Sao_Paulo";

/**
 * Formata uma data/hora ISO (`events.event_date`) em português, sempre no
 * fuso de São Paulo (independente do timezone do servidor onde o SSR roda,
 * ex: containers Railway costumam rodar em UTC).
 */
export function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const datePart = date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: BR_TIME_ZONE,
  });

  const hasTime = iso.includes("T");
  if (!hasTime) return datePart;

  const timePart = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: BR_TIME_ZONE,
  });

  return `${datePart} às ${timePart}`;
}

/** Formata `price_cents` (inteiro) como moeda brasileira, ex: "R$ 120,00". */
export function formatPriceCents(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/**
 * `ticket_types.benefits` é `Json` livre (definido pelo Backend). Aceita o
 * formato mais comum (array de strings) e degrada com segurança para outros
 * formatos (array de objetos com label/text/name/description, números,
 * booleanos) sem nunca quebrar a renderização.
 */
export function normalizeBenefits(benefits: Json): string[] {
  if (!Array.isArray(benefits)) return [];

  return benefits
    .map((item): string => {
      if (typeof item === "string") return item;
      if (typeof item === "number" || typeof item === "boolean") {
        return String(item);
      }
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const obj = item as Record<string, Json | undefined>;
        const label = obj.label ?? obj.text ?? obj.name ?? obj.description;
        if (typeof label === "string") return label;
      }
      return "";
    })
    .filter((s) => s.length > 0);
}

/** mm:ss a partir de uma duração em milissegundos (nunca negativo). */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
