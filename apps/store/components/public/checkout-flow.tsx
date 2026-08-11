"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { useExpandableScreen } from "@/components/ui/expandable-screen";
import { Button } from "@/components/ui/button";
import { formatCountdown, formatPriceCents } from "@/components/public/format";
import type { OrderStatus } from "@sitefestas/shared/types/database";

interface CheckoutFlowProps {
  eventId: string;
  eventName: string;
  ticketTypeId: string;
  ticketTypeName: string;
  priceCents: number;
  /** Vagas restantes no momento em que a página carregou (limite superior
   * best-effort para o seletor de quantidade — a validação real de estoque
   * acontece no servidor, em `POST /api/orders`). */
  available: number;
}

interface CreateOrderResponse {
  orderId: string;
  qrCode: string;
  qrCodeBase64: string;
  expiresAt: string;
}

type Step = "form" | "submitting" | "payment" | "success" | "expired";

const POLL_INTERVAL_MS = 4000;
const MAX_QUANTITY_PER_ORDER = 10;

/** Mantém só dígitos — usado no campo de CPF, exigido pela API do Mercado
 * Pago para cobranças Pix. */
function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function CheckoutFlow({
  eventId,
  eventName,
  ticketTypeId,
  ticketTypeName,
  priceCents,
  available,
}: CheckoutFlowProps) {
  const { isExpanded, collapse } = useExpandableScreen();

  const [step, setStep] = useState<Step>("form");
  const [quantity, setQuantity] = useState(1);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [buyerDocument, setBuyerDocument] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [order, setOrder] = useState<CreateOrderResponse | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [copied, setCopied] = useState(false);

  const maxQuantity = Math.max(1, Math.min(available, MAX_QUANTITY_PER_ORDER));

  // `ExpandableScreenContent` já cuida de scroll-lock; o Escape-to-close não
  // vem pronto no componente vendored (`components/ui/expandable-screen.tsx`)
  // — em vez de reimplementar o componente, usamos o próprio hook público
  // dele (`useExpandableScreen`) pra ligar a tecla Esc ao `collapse()` já
  // existente.
  useEffect(() => {
    if (!isExpanded) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") collapse();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isExpanded, collapse]);

  // Não precisa de efeito pra "resetar ao fechar": `ExpandableScreenContent`
  // só renderiza este componente enquanto `isExpanded` é true (ver
  // `components/ui/expandable-screen.tsx`), então fechar a tela desmonta o
  // `CheckoutFlow` inteiro — reabrir cria uma instância nova, com todos os
  // `useState` já voltando ao valor inicial sozinhos.

  // Countdown até `expiresAt`.
  useEffect(() => {
    if (step !== "payment" || !order) return;

    const tick = () => {
      const ms = new Date(order.expiresAt).getTime() - Date.now();
      setRemainingMs(Math.max(0, ms));
      if (ms <= 0) setStep("expired");
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [step, order]);

  // Polling de status em GET /api/payments/[orderId].
  useEffect(() => {
    if (step !== "payment" || !order) return;

    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/payments/${order.orderId}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data: { status: OrderStatus } = await res.json();
        if (cancelled) return;
        if (data.status === "paid") setStep("success");
        else if (data.status === "expired" || data.status === "cancelled") {
          setStep("expired");
        }
      } catch {
        // Falha de rede pontual no polling — tenta de novo no próximo tick.
      }
    };

    poll();
    const id = window.setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [step, order]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setStep("submitting");

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          buyerName,
          buyerEmail,
          buyerPhone: buyerPhone || undefined,
          buyerDocument: onlyDigits(buyerDocument) || undefined,
          items: [{ ticketTypeId, quantity }],
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error ?? "Não foi possível criar o pedido.");
      }

      setOrder(data as CreateOrderResponse);
      setStep("payment");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Erro inesperado ao gerar o Pix."
      );
      setStep("form");
    }
  }

  function handleRetry() {
    setStep("form");
    setOrder(null);
    setErrorMessage(null);
  }

  async function handleCopy() {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.qrCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMessage("Não foi possível copiar automaticamente. Selecione o código manualmente.");
    }
  }

  const totalCents = priceCents * quantity;

  return (
    <div className="flex min-h-full flex-col gap-6 px-6 py-16 sm:px-10">
      <div className="flex flex-col gap-1 text-left">
        <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase">
          {eventName}
        </p>
        <h2 className="font-display text-2xl font-black text-foreground uppercase sm:text-3xl">
          {ticketTypeName}
        </h2>
      </div>

      {step === "form" || step === "submitting" ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="quantity" className="text-sm font-medium text-foreground">
              Quantidade
            </label>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Diminuir quantidade"
              >
                −
              </Button>
              <span className="w-8 text-center font-display text-lg font-bold text-foreground">
                {quantity}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                disabled={quantity >= maxQuantity}
                aria-label="Aumentar quantidade"
              >
                +
              </Button>
              <span className="ml-auto font-display text-lg font-black text-primary">
                {formatPriceCents(totalCents)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="buyerName" className="text-sm font-medium text-foreground">
              Nome completo
            </label>
            <input
              id="buyerName"
              name="buyerName"
              type="text"
              required
              autoComplete="name"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              className="rounded-lg border border-input bg-input/10 px-4 py-2.5 text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
              placeholder="Como está no seu documento"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="buyerEmail" className="text-sm font-medium text-foreground">
              E-mail
            </label>
            <input
              id="buyerEmail"
              name="buyerEmail"
              type="email"
              required
              autoComplete="email"
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              className="rounded-lg border border-input bg-input/10 px-4 py-2.5 text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
              placeholder="seuemail@exemplo.com"
            />
            <p className="text-xs text-muted-foreground">
              O ingresso (QR Code) é enviado pra este e-mail assim que o Pix é confirmado.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="buyerPhone" className="text-sm font-medium text-foreground">
                Telefone
              </label>
              <input
                id="buyerPhone"
                name="buyerPhone"
                type="tel"
                autoComplete="tel"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                className="rounded-lg border border-input bg-input/10 px-4 py-2.5 text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
                placeholder="(11) 91234-5678"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="buyerDocument" className="text-sm font-medium text-foreground">
                CPF
              </label>
              <input
                id="buyerDocument"
                name="buyerDocument"
                type="text"
                inputMode="numeric"
                required
                maxLength={14}
                value={buyerDocument}
                onChange={(e) => setBuyerDocument(e.target.value)}
                className="rounded-lg border border-input bg-input/10 px-4 py-2.5 text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
                placeholder="000.000.000-00"
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            O CPF é exigido pelo Mercado Pago para gerar a cobrança Pix.
          </p>

          {errorMessage ? (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
              {errorMessage}
            </p>
          ) : null}

          <Button
            type="submit"
            size="lg"
            disabled={step === "submitting" || available <= 0}
            className="font-display tracking-wide uppercase"
          >
            {step === "submitting" ? (
              <>
                <Loader2 className="animate-spin" /> Gerando Pix...
              </>
            ) : (
              `Pagar ${formatPriceCents(totalCents)} com Pix`
            )}
          </Button>
        </form>
      ) : null}

      {step === "payment" && order ? (
        <div className="flex flex-col items-center gap-5 text-center">
          <p className="text-sm text-muted-foreground">
            Escaneie o QR Code com o app do seu banco ou copie o código Pix abaixo.
          </p>

          {/* eslint-disable-next-line @next/next/no-img-element -- base64 gerado dinamicamente pelo Mercado Pago, não é asset estático */}
          <img
            src={`data:image/png;base64,${order.qrCodeBase64}`}
            alt="QR Code Pix"
            className="h-56 w-56 rounded-xl border border-border bg-white p-2"
          />

          <div className="flex w-full flex-col gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2.5">
              <code className="flex-1 overflow-hidden text-left text-xs break-all text-foreground/80">
                {order.qrCode}
              </code>
              <Button
                type="button"
                variant="secondary"
                size="icon-sm"
                onClick={handleCopy}
                aria-label="Copiar código Pix"
              >
                {copied ? <Check /> : <Copy />}
              </Button>
            </div>
            {copied ? (
              <p className="text-xs text-primary">Código copiado!</p>
            ) : null}
          </div>

          <div className="flex flex-col items-center gap-1">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">
              Expira em
            </p>
            <p className="font-display text-3xl font-black text-foreground tabular-nums">
              {formatCountdown(remainingMs)}
            </p>
          </div>

          <p className="text-xs text-muted-foreground">
            Assim que o pagamento for confirmado esta tela atualiza sozinha.
          </p>
        </div>
      ) : null}

      {step === "success" ? (
        <div className="flex flex-col items-center gap-4 py-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Check className="size-8" />
          </div>
          <h3 className="font-display text-2xl font-black text-foreground uppercase">
            Pagamento confirmado!
          </h3>
          <p className="max-w-sm text-sm text-muted-foreground">
            Seu ingresso já está sendo enviado para <strong className="text-foreground">{buyerEmail || "o e-mail informado"}</strong>, com o QR Code de entrada. Fique de olho na caixa de entrada (e no spam, só por garantia).
          </p>
          <Button type="button" variant="outline" onClick={collapse}>
            Fechar
          </Button>
        </div>
      ) : null}

      {step === "expired" ? (
        <div className="flex flex-col items-center gap-4 py-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-destructive/15 text-destructive">
            !
          </div>
          <h3 className="font-display text-2xl font-black text-foreground uppercase">
            Tempo esgotado
          </h3>
          <p className="max-w-sm text-sm text-muted-foreground">
            O prazo pra pagar esse Pix acabou e o pedido foi cancelado automaticamente. Nenhum valor foi cobrado — você pode gerar um novo pedido.
          </p>
          <Button
            type="button"
            size="lg"
            onClick={handleRetry}
            className="font-display tracking-wide uppercase"
          >
            Tentar novamente
          </Button>
        </div>
      ) : null}
    </div>
  );
}
