"use client";

import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface ConfirmSubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  confirmMessage: string;
}

/**
 * Botão de submit que pede confirmação nativa do browser antes de deixar o
 * `<form action={serverAction}>` pai prosseguir — usado nas ações
 * destrutivas simples (ex: excluir lote) sem precisar de um modal próprio.
 */
export function ConfirmSubmitButton({
  confirmMessage,
  className,
  children,
  onClick,
  ...props
}: ConfirmSubmitButtonProps) {
  return (
    <button
      type="submit"
      className={cn(
        "text-destructive hover:underline disabled:opacity-50",
        className
      )}
      onClick={(e) => {
        if (!window.confirm(confirmMessage)) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      {...props}
    >
      {children}
    </button>
  );
}
