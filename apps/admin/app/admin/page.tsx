import Link from "next/link";
import { Wallet, Calendar, Ticket } from "lucide-react";
import { getCurrentEvent, getDashboardMetrics } from "@/components/admin/queries";
import { formatCents, formatDateTime } from "@/components/admin/format";
import { MetricCard } from "@/components/admin/metric-card";
import { Meter } from "@/components/admin/meter";
import { EventCountdown } from "@/components/admin/event-countdown";
import { SalesLineChart, TicketTypeBarChart } from "@/components/admin/dashboard-charts";
import { buttonVariants } from "@/components/ui/button";

// Métricas do dashboard dependem de dados frescos do Supabase (vendas,
// check-ins) — nunca deve ficar preso numa versão estática antiga.
export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const event = await getCurrentEvent();

  if (!event) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border py-24 text-center">
        <h1 className="font-display text-2xl font-black text-foreground uppercase">
          Nenhum evento configurado
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Crie o evento na tela de Configurações pra começar a vender ingressos e ver
          métricas aqui.
        </p>
        <Link href="/admin/settings" className={buttonVariants()}>
          Ir para Configurações
        </Link>
      </div>
    );
  }

  const metrics = await getDashboardMetrics(event.id);
  const available = Math.max(0, metrics.capacity - metrics.ticketsSold);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase">
          Dashboard
        </p>
        <h1 className="font-display text-2xl font-black text-foreground uppercase sm:text-3xl">
          {event.name}
        </h1>
      </div>

      {/* Cards de destaque — únicos lugares (além da tela de check-in "válido")
          com licença pra glow, conforme a diretriz de estética do agente. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard
          glow
          label="Total vendido"
          value={formatCents(metrics.totalRevenueCents)}
          sublabel={`${metrics.ticketsSold} ingresso${metrics.ticketsSold === 1 ? "" : "s"} emitido${metrics.ticketsSold === 1 ? "" : "s"}`}
          icon={<Wallet className="size-5" />}
        />
        <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-card p-6 shadow-[0_0_40px_-12px_var(--primary)]">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-accent/25 blur-3xl"
          />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Contagem regressiva
              </span>
              <EventCountdown eventDateIso={event.event_date} />
              {event.event_date ? (
                <span className="text-sm text-muted-foreground">
                  {formatDateTime(event.event_date)}
                </span>
              ) : null}
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Calendar className="size-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Métricas limpas — sem glow, os números são o destaque aqui. */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-card p-6 sm:grid-cols-3">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Ticket className="size-4" /> Ingressos vs capacidade
          </div>
          <Meter
            label="Vendidos"
            value={metrics.ticketsSold}
            total={metrics.capacity}
            valueLabel={`${metrics.ticketsSold} de ${metrics.capacity}`}
            hint={`${available} disponíveis`}
          />
        </div>
        <Meter
          label="Taxa de conversão"
          value={metrics.conversion.paid}
          total={metrics.conversion.total}
          valueLabel={`${metrics.conversion.paid} pagos de ${metrics.conversion.total} pedidos`}
          hint="Pix tem abandono alto"
          tone="accent"
        />
        <Meter
          label="Taxa de check-in"
          value={metrics.checkin.used}
          total={metrics.checkin.total}
          valueLabel={`${metrics.checkin.used} de ${metrics.checkin.total} validados`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-4 font-display text-sm font-bold tracking-wide text-foreground uppercase">
            Vendas por dia
          </h2>
          <SalesLineChart data={metrics.salesByDay} />
        </div>
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-4 font-display text-sm font-bold tracking-wide text-foreground uppercase">
            Distribuição por tipo de ingresso
          </h2>
          <TicketTypeBarChart data={metrics.ticketTypeDistribution} />
        </div>
      </div>
    </div>
  );
}
