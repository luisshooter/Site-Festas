"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Aciona `window.print()`. A folha impressa some com a sidebar/topbar do
 * admin (classes `print:hidden` em `AdminShell`) e com este próprio botão
 * (`print:hidden` abaixo), deixando só o comprovante — ver `@media print`
 * embutido em `app/admin/orders/[orderId]/page.tsx` pro tamanho de página.
 *
 * Fora de escopo (documentado aqui, não implementado): impressão térmica
 * ESC/POS (impressoras de cupom não-fiscal comuns em portarias de evento).
 * O formato alvo aqui é A4 comum — se o evento precisar de impressora
 * térmica dedicada, isso é um adaptador de output separado (ESC/POS
 * comandos brutos via porta serial/USB), não uma folha de estilo.
 */
export function PrintButton() {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => window.print()}
      className="print:hidden"
    >
      <Printer /> Imprimir
    </Button>
  );
}
