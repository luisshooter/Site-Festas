"use client";

import { useState, useTransition } from "react";
import { Mail, Check, Loader2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ResendEmailButtonProps {
  orderId: string;
  action: (orderId: string) => Promise<{ ok: boolean; message: string }>;
  className?: string;
}

/**
 * Botão "reenviar e-mail" da lista de pedidos. Chama a Server Action
 * diretamente (Next.js trata uma função `"use server"` importada num Client
 * Component como uma chamada RPC) — não precisa de rota `/api` própria pra
 * isso, já que é uma ação exclusiva do admin autenticado.
 */
export function ResendEmailButton({ orderId, action, className }: ResendEmailButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  function handleClick() {
    setResult(null);
    startTransition(async () => {
      try {
        const res = await action(orderId);
        setResult(res);
      } catch {
        setResult({ ok: false, message: "Falha inesperada ao reenviar." });
      } finally {
        window.setTimeout(() => setResult(null), 4000);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60",
          className
        )}
      >
        {isPending ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <Mail className="size-3.5" />
        )}
        Reenviar e-mail
      </button>
      {result ? (
        <span
          className={cn(
            "flex items-center gap-1 text-xs",
            result.ok ? "text-primary" : "text-destructive"
          )}
        >
          {result.ok ? <Check className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
          {result.message}
        </span>
      ) : null}
    </div>
  );
}
