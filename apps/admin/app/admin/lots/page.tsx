import Link from "next/link";
import { getCurrentEvent, getLots } from "@/components/admin/queries";
import { formatCents } from "@/components/admin/format";
import { LotForm } from "@/components/admin/lot-form";
import { DeleteLotButton } from "@/components/admin/delete-lot-button";
import { LotAccordionItem } from "@/components/admin/lot-accordion-item";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminLotsPage() {
  const event = await getCurrentEvent();

  if (!event) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border py-24 text-center">
        <h1 className="font-display text-2xl font-black text-foreground uppercase">
          Nenhum evento configurado
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Crie o evento em Configurações antes de cadastrar lotes.
        </p>
        <Link href="/admin/settings" className={buttonVariants()}>
          Ir para Configurações
        </Link>
      </div>
    );
  }

  const lots = await getLots(event.id);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase">Lotes</p>
        <h1 className="font-display text-2xl font-black text-foreground uppercase sm:text-3xl">
          Ingressos de {event.name}
        </h1>
      </div>

      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-4 font-display text-sm font-bold tracking-wide text-foreground uppercase">
          Novo lote
        </h2>
        <LotForm eventId={event.id} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-sm font-bold tracking-wide text-foreground uppercase">
          Lotes existentes ({lots.length})
        </h2>

        {lots.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Nenhum lote cadastrado ainda.
          </p>
        ) : (
          lots.map((lot) => {
            const available = Math.max(0, lot.quantity_total - lot.quantity_sold);
            return (
              <LotAccordionItem
                key={lot.id}
                title={lot.name}
                meta={`${formatCents(lot.price_cents)} · ${lot.quantity_sold} vendidos · ${available} disponíveis de ${lot.quantity_total}`}
                actions={<DeleteLotButton lotId={lot.id} lotName={lot.name} />}
              >
                <LotForm eventId={event.id} lot={lot} />
              </LotAccordionItem>
            );
          })
        )}
      </section>
    </div>
  );
}
