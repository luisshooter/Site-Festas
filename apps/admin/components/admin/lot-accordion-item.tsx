"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface LotAccordionItemProps {
  title: string;
  meta: string;
  actions: ReactNode;
  children: ReactNode;
}

/**
 * Cabeçalho expansível pra cada lote na lista de `/admin/lots`. Implementado
 * com `useState` (não `<details>/<summary>`) de propósito: o botão de
 * excluir vive na mesma linha do cabeçalho, e um `<button>` de ação dentro
 * de um `<summary>` clicável herda o toggle nativo do `<details>` mesmo
 * chamando `stopPropagation` de formas inconsistentes entre browsers — como
 * componente client, o toggle e a ação de excluir são handlers React
 * independentes, sem essa ambiguidade.
 */
export function LotAccordionItem({ title, meta, actions, children }: LotAccordionItemProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex flex-1 items-center justify-between gap-4 text-left"
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-display text-base font-bold text-foreground">{title}</span>
            <span className="text-sm text-muted-foreground">{meta}</span>
          </div>
          <ChevronDown
            className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
          />
        </button>
        {actions}
      </div>
      {open ? <div className="border-t border-border px-6 py-4">{children}</div> : null}
    </div>
  );
}
