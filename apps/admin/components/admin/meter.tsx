import { cn } from "@/lib/utils";

interface MeterProps {
  label: string;
  value: number;
  total: number;
  /** Texto customizado central (ex: "42 / 120"). Se omitido, usa `value / total`. */
  valueLabel?: string;
  hint?: string;
  /** Cor do preenchimento — mantém o princípio "uma métrica, um hue" do
   * dataviz (nunca cores diferentes competindo dentro do mesmo meter). */
  tone?: "primary" | "accent";
  className?: string;
}

/**
 * Meter simples (razão contra um limite) — usado pra taxa de check-in e taxa
 * de conversão do dashboard. Preferido a um gráfico de pizza/rosca aqui: é a
 * forma certa pra "um único valor contra um total" (ver skill de dataviz,
 * `choosing-a-form.md`: "single ratio against a limit" -> Meter, não pizza).
 * A trilha não preenchida usa um tom mais claro do MESMO hue (nunca uma
 * segunda cor), então o estado inteiro se lê numa cor só.
 */
export function Meter({
  label,
  value,
  total,
  valueLabel,
  hint,
  tone = "primary",
  className,
}: MeterProps) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 1000) / 10) : 0;
  const fillClass = tone === "accent" ? "bg-accent" : "bg-primary";
  const trackClass = tone === "accent" ? "bg-accent/15" : "bg-primary/15";

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className="font-display text-2xl font-black text-foreground">
          {pct}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className={cn("h-2.5 w-full overflow-hidden rounded-full", trackClass)}
      >
        <div
          className={cn("h-full rounded-full transition-[width]", fillClass)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{valueLabel ?? `${value} de ${total}`}</span>
        {hint ? <span>{hint}</span> : null}
      </div>
    </div>
  );
}
