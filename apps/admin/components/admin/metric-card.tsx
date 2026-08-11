import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  label: string;
  value: ReactNode;
  sublabel?: ReactNode;
  icon?: ReactNode;
  /** Só os cards de destaque (total vendido, contagem regressiva) usam glow —
   * ver diretriz de estética do agente Admin: efeitos festivos só no topo do
   * dashboard e nas telas de sucesso, nunca em gráficos/tabelas/check-in. */
  glow?: boolean;
  className?: string;
}

export function MetricCard({
  label,
  value,
  sublabel,
  icon,
  glow = false,
  className,
}: MetricCardProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-card p-6",
        glow && "border-primary/30 shadow-[0_0_40px_-12px_var(--primary)]",
        className
      )}
    >
      {glow ? (
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-primary/25 blur-3xl"
        />
      ) : null}
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {label}
          </span>
          <span className="font-display text-3xl font-black text-foreground">
            {value}
          </span>
          {sublabel ? (
            <span className="text-sm text-muted-foreground">{sublabel}</span>
          ) : null}
        </div>
        {icon ? (
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl",
              glow ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
            )}
          >
            {icon}
          </div>
        ) : null}
      </div>
    </div>
  );
}
