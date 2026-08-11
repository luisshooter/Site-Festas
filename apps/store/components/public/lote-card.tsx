"use client";

import {
  Expandable,
  ExpandableCard,
  ExpandableCardContent,
  ExpandableCardHeader,
  ExpandableContent,
  ExpandableTrigger,
} from "@/components/ui/expandable";
import {
  ExpandableScreen,
  ExpandableScreenContent,
  ExpandableScreenTrigger,
} from "@/components/ui/expandable-screen";
import { Button } from "@/components/ui/button";
import { CheckoutFlow } from "@/components/public/checkout-flow";
import { formatPriceCents, normalizeBenefits } from "@/components/public/format";
import type { TicketType } from "@sitefestas/shared/types/database";

interface LoteCardProps {
  eventId: string;
  eventName: string;
  ticketType: TicketType;
}

// Valores fixos (px) testados para não cortar conteúdo a partir de ~375px de
// largura de viewport (iPhone SE/mini): 328px de card + folga lateral do
// próprio wrapper do Expandable (`max-w-[calc(100%-1rem)]`) cabem com sobra
// em qualquer tela >= 344px. A largura não muda entre colapsado/expandido —
// só a altura, que no estado expandido fica `undefined` (o componente mede o
// conteúdo real via `react-use-measure`), evitando cortar benefícios longos.
const COLLAPSED_SIZE = { width: 328, height: 248 };
const EXPANDED_SIZE = { width: 328, height: undefined };

export function LoteCard({ eventId, eventName, ticketType }: LoteCardProps) {
  const available = Math.max(
    0,
    ticketType.quantity_total - ticketType.quantity_sold
  );
  const soldOut = available <= 0;
  const benefits = normalizeBenefits(ticketType.benefits);

  return (
    <Expandable
      expandDirection="vertical"
      expandBehavior="replace"
      transitionDuration={0.35}
    >
      <ExpandableCard
        collapsedSize={COLLAPSED_SIZE}
        expandedSize={EXPANDED_SIZE}
        className="bg-transparent"
      >
        <ExpandableTrigger>
          <ExpandableCardHeader>
            <div className="flex w-full flex-col gap-1 text-left">
              <span className="font-display text-lg leading-tight font-bold tracking-wide text-foreground uppercase">
                {ticketType.name}
              </span>
              <span className="font-display text-2xl font-black text-primary">
                {formatPriceCents(ticketType.price_cents)}
              </span>
              <span className="text-sm text-muted-foreground">
                {soldOut
                  ? "Esgotado"
                  : `${available} vaga${available === 1 ? "" : "s"} restante${
                      available === 1 ? "" : "s"
                    }`}
              </span>
            </div>
          </ExpandableCardHeader>
        </ExpandableTrigger>

        <ExpandableCardContent>
          <div className="flex flex-col gap-4">
            {/* Passivo de propósito: só o header (acima) alterna
                expandir/colapsar. Deixar o conteúdo expandido fora do
                trigger evita colapsar o card sem querer ao selecionar texto
                dos benefícios. */}
            <ExpandableContent preset="slide-down" stagger>
              <div className="flex flex-col gap-3 border-t border-border pt-4 text-left">
                {ticketType.description ? (
                  <p className="text-sm text-muted-foreground">
                    {ticketType.description}
                  </p>
                ) : null}

                {benefits.length > 0 ? (
                  <div>
                    <p className="mb-1 text-xs font-semibold tracking-wide text-accent uppercase">
                      O que está incluso
                    </p>
                    <ul className="flex flex-col gap-1 text-sm text-foreground/90">
                      {benefits.map((benefit, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-primary">•</span>
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {ticketType.refund_policy ? (
                  <div>
                    <p className="mb-1 text-xs font-semibold tracking-wide text-accent uppercase">
                      Política de reembolso
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {ticketType.refund_policy}
                    </p>
                  </div>
                ) : null}
              </div>
            </ExpandableContent>

            {/* Papel fixo: Comprar SEMPRE é ExpandableScreenTrigger (morph pra
                checkout em tela cheia), nunca reaproveita o Expandable dos
                lotes. `stopPropagation` evita que o clique também
                colapse/expanda o card de detalhes do lote por baixo. */}
            <div onClick={(e) => e.stopPropagation()}>
              <ExpandableScreen
                layoutId={`checkout-${ticketType.id}`}
                contentRadius="1.5rem"
              >
                <ExpandableScreenTrigger className="block w-full">
                  <Button
                    type="button"
                    size="lg"
                    disabled={soldOut}
                    className="w-full font-display tracking-wide uppercase"
                  >
                    {soldOut ? "Esgotado" : "Comprar"}
                  </Button>
                </ExpandableScreenTrigger>
                <ExpandableScreenContent
                  className="mx-auto max-w-2xl bg-background"
                  closeButtonClassName="text-foreground bg-white/5 hover:bg-white/10"
                >
                  <CheckoutFlow
                    eventId={eventId}
                    eventName={eventName}
                    ticketTypeId={ticketType.id}
                    ticketTypeName={ticketType.name}
                    priceCents={ticketType.price_cents}
                    available={available}
                  />
                </ExpandableScreenContent>
              </ExpandableScreen>
            </div>
          </div>
        </ExpandableCardContent>
      </ExpandableCard>
    </Expandable>
  );
}
