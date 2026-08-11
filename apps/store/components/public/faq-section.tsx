"use client";

import { useState } from "react";
import { Reveal } from "@/components/public/reveal";

const FAQ_ITEMS = [
  {
    q: "Como eu recebo meu ingresso?",
    a: "Assim que o pagamento via Pix é confirmado, o ingresso digital (com QR Code de entrada) é enviado automaticamente para o e-mail informado na compra.",
  },
  {
    q: "Quanto tempo eu tenho para pagar o Pix?",
    a: "O QR Code gerado tem um prazo de validade, mostrado na tela com uma contagem regressiva. Se ele expirar antes do pagamento, é só voltar e gerar um novo pedido.",
  },
  {
    q: "Posso pedir reembolso?",
    a: 'As condições de reembolso variam por lote e ficam detalhadas dentro de cada card de ingresso, no campo "Política de reembolso".',
  },
  {
    q: "Posso comprar mais de um ingresso no mesmo pedido?",
    a: "Sim — escolha a quantidade desejada no formulário de compra antes de gerar o código Pix.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-24"
    >
      <Reveal className="flex flex-col items-center gap-2 text-center">
        <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase">
          Dúvidas
        </p>
        <h2 className="font-display text-3xl font-black text-foreground uppercase sm:text-4xl">
          Perguntas frequentes
        </h2>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {FAQ_ITEMS.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="font-medium text-foreground">{item.q}</span>
                  <span
                    className={`shrink-0 font-display text-xl text-primary transition-transform duration-300 ${
                      isOpen ? "rotate-45" : ""
                    }`}
                    aria-hidden
                  >
                    +
                  </span>
                </button>
                <div
                  className="grid transition-all duration-300 ease-in-out"
                  style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
                >
                  <div className="overflow-hidden">
                    <p className="px-5 pb-4 text-sm text-muted-foreground">
                      {item.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Reveal>
    </section>
  );
}
