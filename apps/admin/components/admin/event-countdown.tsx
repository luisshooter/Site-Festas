"use client";

import { useEffect, useState } from "react";

interface EventCountdownProps {
  eventDateIso: string | null;
}

interface Parts {
  days: number;
  hours: number;
  minutes: number;
}

function diffParts(targetIso: string): Parts | null {
  const ms = new Date(targetIso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const totalMinutes = Math.floor(ms / 60000);
  return {
    days: Math.floor(totalMinutes / (60 * 24)),
    hours: Math.floor((totalMinutes / 60) % 24),
    minutes: totalMinutes % 60,
  };
}

/**
 * Contagem regressiva pro evento — um dos poucos lugares do painel com
 * licença pra efeito "festivo" (card de destaque do dashboard, ver diretriz
 * de estética do agente). Atualiza a cada minuto no client; o primeiro
 * render (SSR) já vem com o valor calculado a partir de `eventDateIso` pra
 * não piscar "carregando".
 */
export function EventCountdown({ eventDateIso }: EventCountdownProps) {
  const [parts, setParts] = useState<Parts | null>(() =>
    eventDateIso ? diffParts(eventDateIso) : null
  );

  useEffect(() => {
    if (!eventDateIso) return;
    const id = window.setInterval(() => {
      setParts(diffParts(eventDateIso));
    }, 60_000);
    return () => window.clearInterval(id);
  }, [eventDateIso]);

  if (!eventDateIso) {
    return (
      <span className="font-display text-2xl font-black text-foreground">
        Data não definida
      </span>
    );
  }

  if (!parts) {
    return (
      <span className="font-display text-2xl font-black text-foreground">
        O evento já começou
      </span>
    );
  }

  return (
    <div className="flex items-baseline gap-3">
      <CountdownUnit value={parts.days} label="dias" />
      <CountdownUnit value={parts.hours} label="h" />
      <CountdownUnit value={parts.minutes} label="min" />
    </div>
  );
}

function CountdownUnit({ value, label }: { value: number; label: string }) {
  return (
    <span className="font-display text-3xl font-black text-foreground">
      {value}
      <span className="ml-1 text-base font-bold text-accent">{label}</span>
    </span>
  );
}
