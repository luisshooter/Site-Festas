/**
 * Formatadores usados só pelo painel Admin. É uma cópia enxuta e independente
 * de `components/public/format.ts` (não importamos de lá de propósito — os
 * dois módulos pertencem a agentes/escopos diferentes segundo
 * `docs/ARCHITECTURE.md`, e o conjunto de utilidades que o admin precisa é
 * um pouco diferente: cents -> reais em contexto de formulário, datas curtas
 * de tabela, CSV, etc).
 */

const BR_TIME_ZONE = "America/Sao_Paulo";

/** Formata `*_cents` (inteiro) como moeda brasileira, ex: "R$ 120,00". */
export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/**
 * Converte um valor de formulário em reais pra centavos (inteiro). Nunca
 * lança — entradas inválidas viram 0.
 *
 * IMPORTANTE: o campo de preço do formulário de lotes é um
 * `<input type="number" step="0.01">` — pelo spec do HTML, o `value` desse
 * input SEMPRE usa ponto como separador decimal (ex: "120.5"),
 * independente do locale do navegador, e nunca tem separador de milhar.
 * Por isso só trocamos vírgula por ponto (cobre o caso raro de alguém
 * colar um valor em formato BR em algum outro campo texto) sem tentar
 * remover pontos — removê-los trataria "120.50" como "12050".
 */
export function parseReaisToCents(value: string): number {
  const normalized = value.trim().replace(",", ".");
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

/** Centavos -> string decimal pronta para popular um `<input type="number">`
 * (sempre com ponto, nunca vírgula — é o formato que o input HTML espera). */
export function centsToInputValue(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** Data curta pt-BR (ex: "06/08/2026"), sempre no fuso de São Paulo. */
export function formatDateShort(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("pt-BR", { timeZone: BR_TIME_ZONE });
}

/** Data + hora pt-BR (ex: "06/08/2026 às 14:32"), fuso de São Paulo. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const datePart = date.toLocaleDateString("pt-BR", { timeZone: BR_TIME_ZONE });
  const timePart = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: BR_TIME_ZONE,
  });
  return `${datePart} às ${timePart}`;
}

/** Chave de dia sortável (YYYY-MM-DD) no fuso de São Paulo — usada pra
 * agrupar pedidos por dia no gráfico de vendas. O locale "sv-SE" é um truque
 * comum: a Suécia usa formato ISO (YYYY-MM-DD) como saída de
 * `toLocaleDateString`, então não precisamos montar a string na mão. */
export function dayKey(iso: string): string {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: BR_TIME_ZONE });
}

/** Formata a chave de dia (YYYY-MM-DD) pro eixo X do gráfico (ex: "06/08"). */
export function formatDayLabel(key: string): string {
  const [, month, day] = key.split("-");
  if (!month || !day) return key;
  return `${day}/${month}`;
}

/** Percentual (0-100, 1 casa decimal só quando não é inteiro). */
export function formatPercent(numerator: number, denominator: number): string {
  if (denominator <= 0) return "0%";
  const pct = (numerator / denominator) * 100;
  const rounded = Math.round(pct * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

/** mm:ss a partir de uma duração em milissegundos (nunca negativo). */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Escapa um campo pra CSV (RFC 4180: aspas duplas quando há vírgula, aspas
 * ou quebra de linha no valor). Usado pelo export de pedidos. */
export function csvField(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
